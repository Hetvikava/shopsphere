import { PRODUCTS } from '../data/products.js';
import { SEED_ORDERS } from '../data/orders-seed.js';
import {
  CURRENT_SCHEMA_VERSION,
  STORAGE_KEYS,
  readStorage,
  writeStorage,
} from './storage.js';

export const FREE_SHIPPING_THRESHOLD = 150;
export const STANDARD_SHIPPING_FEE = 12;
export const TAX_RATE = 0.08;
export const PROMO_CODES = {
  SPHERE15: { rate: 0.15, label: '15% Atelier Seasonal Discount' },
};
export const ORDER_STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

function emitStoreEvent(name, detail = {}) {
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

function roundCurrency(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/**
 * Ensure LocalStorage has a valid seeded product catalog.
 * Returns { products, error } so callers can render graceful error states if storage fails.
 */
export function getCatalogProducts() {
  const { value: savedSchema } = readStorage(STORAGE_KEYS.SCHEMA_VERSION, null);

  if (savedSchema !== CURRENT_SCHEMA_VERSION) {
    const writeProducts = writeStorage(STORAGE_KEYS.PRODUCTS, PRODUCTS);
    writeStorage(STORAGE_KEYS.SCHEMA_VERSION, CURRENT_SCHEMA_VERSION);
    if (!writeProducts.ok) {
      return { products: [...PRODUCTS], error: null, fromFallback: true };
    }
    return { products: [...PRODUCTS], error: null, fromFallback: false };
  }

  const { value, error } = readStorage(STORAGE_KEYS.PRODUCTS, null);
  if (error || !Array.isArray(value) || value.length === 0) {
    return {
      products: [],
      error: error || new Error('Catalog data is unavailable or corrupted.'),
      fromFallback: false,
    };
  }

  return { products: value, error: null, fromFallback: false };
}

/**
 * Look up a single product by ID from persisted catalog (or seed fallback).
 */
export function getProductById(productId) {
  const { products } = getCatalogProducts();
  const source = products.length > 0 ? products : PRODUCTS;
  return source.find((p) => p.id === productId) || null;
}

/**
 * Reset the catalog dataset in LocalStorage back to the curated seed products.
 */
export function resetCatalogProducts() {
  writeStorage(STORAGE_KEYS.PRODUCTS, PRODUCTS);
  writeStorage(STORAGE_KEYS.SCHEMA_VERSION, CURRENT_SCHEMA_VERSION);
  return [...PRODUCTS];
}

// ============================================================================
// SHOPPING CART PERSISTENCE & CALCULATIONS
// ============================================================================

/**
 * Read raw sanitized cart items from LocalStorage.
 * @returns {Array<{ productId: string, quantity: number, addedAt: string }>}
 */
export function getCartItems() {
  const { value, error } = readStorage(STORAGE_KEYS.CART, []);
  if (error || !Array.isArray(value)) return [];

  return value.filter(
    (item) =>
      item &&
      typeof item.productId === 'string' &&
      Number.isInteger(item.quantity) &&
      item.quantity >= 1
  );
}

function saveCartItems(items) {
  const res = writeStorage(STORAGE_KEYS.CART, items);
  emitStoreEvent('shopsphere:cart-changed', getCartSummary());
  return res.ok;
}

/**
 * Add a validated quantity of a product to the cart, respecting available stock.
 */
export function addToCart(productId, quantity = 1) {
  const product = getProductById(productId);
  if (!product) {
    return { ok: false, reason: 'not_found', message: 'Product could not be found.' };
  }
  if (!Number.isInteger(product.stock) || product.stock <= 0) {
    return { ok: false, reason: 'out_of_stock', message: `${product.name} is currently out of stock.` };
  }

  const parsedQty = Number(quantity);
  if (!Number.isInteger(parsedQty) || parsedQty < 1) {
    return { ok: false, reason: 'invalid_quantity', message: 'Quantity must be a whole number of at least 1.' };
  }

  const items = getCartItems();
  const existing = items.find((i) => i.productId === productId);
  const currentQty = existing ? existing.quantity : 0;

  if (currentQty >= product.stock) {
    return {
      ok: false,
      reason: 'max_stock',
      message: `Maximum available stock (${product.stock}) for ${product.name} is already in your bag.`,
    };
  }

  const targetQty = Math.min(currentQty + parsedQty, product.stock);
  const clamped = targetQty < currentQty + parsedQty;

  if (existing) {
    existing.quantity = targetQty;
  } else {
    items.push({
      productId,
      quantity: targetQty,
      addedAt: new Date().toISOString(),
    });
  }

  saveCartItems(items);
  return {
    ok: true,
    clamped,
    quantity: targetQty,
    message: clamped
      ? `Added to bag (capped at ${product.stock} available in stock).`
      : `Added ${product.name} to your bag.`,
  };
}

/**
 * Update an existing cart item's quantity, preventing invalid/out-of-bounds quantities.
 */
export function updateCartQuantity(productId, nextQuantity) {
  const product = getProductById(productId);
  if (!product) {
    return { ok: false, reason: 'not_found', message: 'Product no longer exists.' };
  }

  const parsed = Number(nextQuantity);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
    return { ok: false, reason: 'invalid_quantity', message: 'Please enter a valid whole number quantity.' };
  }

  if (parsed < 1) {
    return { ok: false, reason: 'min_quantity', message: 'Minimum quantity is 1. Use Remove to delete item.' };
  }

  const maxAllowed = Math.max(0, product.stock);
  if (maxAllowed === 0) {
    removeFromCart(productId);
    return { ok: false, reason: 'out_of_stock', message: `${product.name} is out of stock and was removed.` };
  }

  const clampedQty = Math.min(parsed, maxAllowed);
  const clamped = clampedQty !== parsed;

  const items = getCartItems();
  const target = items.find((i) => i.productId === productId);
  if (!target) {
    return { ok: false, reason: 'not_in_cart', message: 'Item is not in your bag.' };
  }

  target.quantity = clampedQty;
  saveCartItems(items);

  return {
    ok: true,
    clamped,
    quantity: clampedQty,
    message: clamped
      ? `Quantity adjusted to maximum available stock (${maxAllowed}).`
      : `Updated quantity to ${clampedQty}.`,
  };
}

/**
 * Remove a single product from the shopping cart.
 */
export function removeFromCart(productId) {
  const items = getCartItems().filter((i) => i.productId !== productId);
  saveCartItems(items);
  return items;
}

/**
 * Remove all items from the shopping cart.
 */
export function clearCart() {
  saveCartItems([]);
  return [];
}

/**
 * Join cart items with current product catalog and compute subtotal, shipping, tax, and total.
 */
export function getCartSummary() {
  const rawItems = getCartItems();
  const detailedItems = [];
  const validSanitized = [];
  let dirty = false;

  for (const entry of rawItems) {
    const product = getProductById(entry.productId);
    if (!product || product.stock <= 0) {
      dirty = true;
      continue;
    }

    const safeQty = Math.min(Math.max(1, entry.quantity), product.stock);
    if (safeQty !== entry.quantity) dirty = true;

    validSanitized.push({
      productId: entry.productId,
      quantity: safeQty,
      addedAt: entry.addedAt,
    });

    detailedItems.push({
      productId: entry.productId,
      quantity: safeQty,
      addedAt: entry.addedAt,
      product,
      lineTotal: roundCurrency(product.price * safeQty),
    });
  }

  if (dirty) {
    writeStorage(STORAGE_KEYS.CART, validSanitized);
  }

  const itemCount = detailedItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = roundCurrency(detailedItems.reduce((sum, item) => sum + item.lineTotal, 0));
  const shipping =
    itemCount === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const tax = roundCurrency(subtotal * TAX_RATE);
  const total = roundCurrency(subtotal + shipping + tax);
  const freeShippingRemaining = roundCurrency(Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal));

  return {
    items: detailedItems,
    itemCount,
    subtotal,
    shipping,
    tax,
    total,
    freeShippingRemaining,
  };
}

// ============================================================================
// WISHLIST PERSISTENCE & OPERATIONS
// ============================================================================

/**
 * Read persisted wishlist product IDs safely.
 * @returns {string[]}
 */
export function getWishlistIds() {
  const { value, error } = readStorage(STORAGE_KEYS.WISHLIST, []);
  if (error || !Array.isArray(value)) return [];
  return Array.from(new Set(value.filter((id) => typeof id === 'string' && getProductById(id))));
}

function saveWishlistIds(ids) {
  const res = writeStorage(STORAGE_KEYS.WISHLIST, ids);
  emitStoreEvent('shopsphere:wishlist-changed', { ids, count: ids.length });
  return res.ok;
}

export function isInWishlist(productId) {
  return getWishlistIds().includes(productId);
}

/**
 * Toggle a product in/out of the persistent wishlist.
 */
export function toggleWishlist(productId) {
  const product = getProductById(productId);
  if (!product) {
    return { ok: false, added: false, count: getWishlistIds().length };
  }

  const ids = getWishlistIds();
  const exists = ids.includes(productId);
  const nextIds = exists ? ids.filter((id) => id !== productId) : [...ids, productId];
  saveWishlistIds(nextIds);

  return {
    ok: true,
    added: !exists,
    count: nextIds.length,
    product,
    message: !exists
      ? `Saved ${product.name} to your wishlist.`
      : `Removed ${product.name} from your wishlist.`,
  };
}

export function getWishlistProducts() {
  return getWishlistIds()
    .map((id) => getProductById(id))
    .filter(Boolean);
}

export function moveWishlistToCart(productId) {
  const result = addToCart(productId, 1);
  if (result.ok) {
    const nextIds = getWishlistIds().filter((id) => id !== productId);
    saveWishlistIds(nextIds);
  }
  return result;
}

// ============================================================================
// ORDERS, PROMO CODES & SIMULATED CHECKOUT
// ============================================================================

/**
 * Compute pricing breakdown for the current cart with an optional promo code.
 */
export function calculateCheckoutTotals(promoCodeInput = '') {
  const summary = getCartSummary();
  const normalizedCode = promoCodeInput.trim().toUpperCase();
  const promo = normalizedCode ? PROMO_CODES[normalizedCode] || null : null;

  const discount = promo ? roundCurrency(summary.subtotal * promo.rate) : 0;
  const discountedSubtotal = roundCurrency(Math.max(0, summary.subtotal - discount));
  const shipping =
    summary.itemCount === 0 || discountedSubtotal >= FREE_SHIPPING_THRESHOLD
      ? 0
      : STANDARD_SHIPPING_FEE;
  const tax = roundCurrency(discountedSubtotal * TAX_RATE);
  const total = roundCurrency(discountedSubtotal + shipping + tax);

  return {
    ...summary,
    promoCode: promo ? normalizedCode : null,
    promoValid: normalizedCode === '' ? null : Boolean(promo),
    promoLabel: promo ? promo.label : null,
    discount,
    shipping,
    tax,
    total,
  };
}

/**
 * Retrieve all orders from LocalStorage, auto-seeding realistic demo orders on first visit.
 */
export function getOrders() {
  const { value, error } = readStorage(STORAGE_KEYS.ORDERS, null);
  if (error || !Array.isArray(value)) {
    writeStorage(STORAGE_KEYS.ORDERS, SEED_ORDERS);
    return [...SEED_ORDERS];
  }
  return value;
}

export function getOrderById(orderId) {
  return getOrders().find((o) => o.id === orderId) || null;
}

/**
 * Place a simulated order: validates stock, deducts product inventory, saves order, and clears cart.
 */
export function placeDemoOrder({
  customerName,
  customerEmail,
  shippingAddress,
  paymentMethod,
  promoCode = '',
}) {
  const totals = calculateCheckoutTotals(promoCode);
  if (totals.items.length === 0) {
    return { ok: false, message: 'Your shopping bag is empty.' };
  }

  const { products } = getCatalogProducts();
  const nextProducts = products.map((p) => ({ ...p }));

  // Verify stock for every item before committing changes
  for (const entry of totals.items) {
    const prod = nextProducts.find((p) => p.id === entry.productId);
    if (!prod || prod.stock < entry.quantity) {
      return {
        ok: false,
        message: `Insufficient stock for ${entry.product.name}. Please adjust quantity in your bag.`,
      };
    }
    prod.stock -= entry.quantity;
  }

  const orderNumber = Math.floor(1050 + Math.random() * 8900);
  const order = {
    id: `ORD-2026-${orderNumber}`,
    origin: 'demo-checkout',
    customerName: customerName.trim(),
    customerEmail: customerEmail.trim(),
    shippingAddress: {
      street: shippingAddress.street.trim(),
      city: shippingAddress.city.trim(),
      postalCode: shippingAddress.postalCode.trim(),
      country: shippingAddress.country.trim(),
    },
    paymentMethod,
    promoCode: totals.promoCode,
    discount: totals.discount,
    items: totals.items.map((entry) => ({
      productId: entry.productId,
      name: entry.product.name,
      category: entry.product.category,
      unitPrice: entry.product.price,
      quantity: entry.quantity,
      image: entry.product.image,
      studioCutout: Boolean(entry.product.studioCutout),
    })),
    subtotal: totals.subtotal,
    shipping: totals.shipping,
    tax: totals.tax,
    total: totals.total,
    status: 'Pending',
    createdAt: new Date().toISOString(),
  };

  // Persist updated product stock and new order
  writeStorage(STORAGE_KEYS.PRODUCTS, nextProducts);
  const orders = [order, ...getOrders()];
  writeStorage(STORAGE_KEYS.ORDERS, orders);
  clearCart();
  emitStoreEvent('shopsphere:orders-changed', { orders, latestOrder: order });

  return { ok: true, order };
}

export function updateOrderStatus(orderId, nextStatus) {
  if (!ORDER_STATUSES.includes(nextStatus)) {
    return { ok: false, message: 'Invalid order status.' };
  }
  const orders = getOrders().map((order) =>
    order.id === orderId ? { ...order, status: nextStatus } : order
  );
  writeStorage(STORAGE_KEYS.ORDERS, orders);
  emitStoreEvent('shopsphere:orders-changed', { orders });
  return { ok: true, orders };
}

// ============================================================================
// ADMIN PRODUCT CRUD, DEMO SESSION & DATA RESET
// ============================================================================

/**
 * Create a new product and persist it to LocalStorage.
 */
export function createProduct(input) {
  const { products } = getCatalogProducts();
  const baseSlug = String(input.name || 'object')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const id = `prod_${baseSlug}_${Date.now().toString(36).slice(-4)}`;

  const price = Number(input.price);
  const compareRaw = input.compareAtPrice === '' || input.compareAtPrice === null ? null : Number(input.compareAtPrice);
  const stock = Number(input.stock);

  const newProduct = {
    id,
    sku: String(input.sku).trim().toUpperCase(),
    name: String(input.name).trim(),
    category: String(input.category).trim(),
    price: roundCurrency(price),
    compareAtPrice: compareRaw && compareRaw > price ? roundCurrency(compareRaw) : null,
    rating: Number(input.rating) || 4.8,
    reviewCount: Number(input.reviewCount) || 1,
    stock: Number.isInteger(stock) && stock >= 0 ? stock : 0,
    featured: Boolean(input.featured),
    badge: input.badge ? String(input.badge).trim() : null,
    badgeType: input.badgeType || (compareRaw && compareRaw > price ? 'sale' : 'new'),
    image: String(input.image || './assets/images/placeholder-product.svg').trim(),
    studioCutout: Boolean(input.studioCutout),
    alt: String(input.name).trim(),
    description: String(input.description || '').trim(),
    material: String(input.material || 'Crafted natural materials').trim(),
    dimensions: String(input.dimensions || 'Standard edition').trim(),
    createdAt: new Date().toISOString(),
  };

  const nextProducts = [newProduct, ...products];
  writeStorage(STORAGE_KEYS.PRODUCTS, nextProducts);
  emitStoreEvent('shopsphere:products-changed', { products: nextProducts, product: newProduct });
  return { ok: true, product: newProduct, products: nextProducts };
}

/**
 * Update an existing product by ID and persist to LocalStorage.
 */
export function updateProduct(productId, updates) {
  const { products } = getCatalogProducts();
  const idx = products.findIndex((p) => p.id === productId);
  if (idx === -1) {
    return { ok: false, message: 'Product not found.' };
  }

  const current = products[idx];
  const price = updates.price !== undefined ? roundCurrency(Number(updates.price)) : current.price;
  const compareRaw =
    updates.compareAtPrice === '' || updates.compareAtPrice === null
      ? null
      : updates.compareAtPrice !== undefined
        ? Number(updates.compareAtPrice)
        : current.compareAtPrice;
  const stock =
    updates.stock !== undefined ? Math.max(0, Math.trunc(Number(updates.stock))) : current.stock;

  const updated = {
    ...current,
    sku: updates.sku !== undefined ? String(updates.sku).trim().toUpperCase() : current.sku,
    name: updates.name !== undefined ? String(updates.name).trim() : current.name,
    category: updates.category !== undefined ? String(updates.category).trim() : current.category,
    price,
    compareAtPrice: compareRaw && compareRaw > price ? roundCurrency(compareRaw) : null,
    stock,
    featured: updates.featured !== undefined ? Boolean(updates.featured) : current.featured,
    badge: updates.badge !== undefined ? (updates.badge ? String(updates.badge).trim() : null) : current.badge,
    image: updates.image !== undefined ? String(updates.image).trim() || current.image : current.image,
    studioCutout: updates.studioCutout !== undefined ? Boolean(updates.studioCutout) : current.studioCutout,
    description: updates.description !== undefined ? String(updates.description).trim() : current.description,
    material: updates.material !== undefined ? String(updates.material).trim() : current.material,
    dimensions: updates.dimensions !== undefined ? String(updates.dimensions).trim() : current.dimensions,
  };

  const nextProducts = [...products];
  nextProducts[idx] = updated;
  writeStorage(STORAGE_KEYS.PRODUCTS, nextProducts);
  emitStoreEvent('shopsphere:products-changed', { products: nextProducts, product: updated });
  // Re-evaluate cart against updated price/stock
  emitStoreEvent('shopsphere:cart-changed', getCartSummary());
  return { ok: true, product: updated, products: nextProducts };
}

/**
 * Delete a product by ID, clean cart & wishlist references, and persist.
 */
export function deleteProduct(productId) {
  const { products } = getCatalogProducts();
  const nextProducts = products.filter((p) => p.id !== productId);
  if (nextProducts.length === products.length) {
    return { ok: false, message: 'Product not found.' };
  }

  writeStorage(STORAGE_KEYS.PRODUCTS, nextProducts);

  // Clean orphaned references in cart & wishlist
  const nextCart = getCartItems().filter((i) => i.productId !== productId);
  writeStorage(STORAGE_KEYS.CART, nextCart);
  const nextWish = getWishlistIds().filter((id) => id !== productId);
  writeStorage(STORAGE_KEYS.WISHLIST, nextWish);

  emitStoreEvent('shopsphere:products-changed', { products: nextProducts });
  emitStoreEvent('shopsphere:cart-changed', getCartSummary());
  emitStoreEvent('shopsphere:wishlist-changed', { ids: nextWish, count: nextWish.length });
  return { ok: true, products: nextProducts };
}

/**
 * Read/write client-side Demo Admin preview session (explicitly NOT real auth).
 */
export function getDemoAdminSession() {
  const { value } = readStorage(STORAGE_KEYS.ADMIN_SESSION, { active: false, enteredAt: null });
  return value && typeof value.active === 'boolean' ? value : { active: false, enteredAt: null };
}

export function setDemoAdminSession(active) {
  const session = {
    active: Boolean(active),
    enteredAt: active ? new Date().toISOString() : null,
  };
  writeStorage(STORAGE_KEYS.ADMIN_SESSION, session);
  return session;
}

/**
 * Reset products, orders, cart, and wishlist back to clean initial demo state.
 */
export function resetAllDemoData() {
  writeStorage(STORAGE_KEYS.PRODUCTS, PRODUCTS);
  writeStorage(STORAGE_KEYS.ORDERS, SEED_ORDERS);
  writeStorage(STORAGE_KEYS.CART, []);
  writeStorage(STORAGE_KEYS.WISHLIST, []);
  writeStorage(STORAGE_KEYS.SCHEMA_VERSION, CURRENT_SCHEMA_VERSION);
  emitStoreEvent('shopsphere:products-changed', { products: [...PRODUCTS] });
  emitStoreEvent('shopsphere:orders-changed', { orders: [...SEED_ORDERS] });
  emitStoreEvent('shopsphere:cart-changed', getCartSummary());
  emitStoreEvent('shopsphere:wishlist-changed', { ids: [], count: 0 });
}


