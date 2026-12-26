import { addToCart, isInWishlist, toggleWishlist } from '../core/store.js';
import { formatCurrency, installDialogLightDismiss } from '../core/utils.js';

const FALLBACK_IMAGE = './assets/images/placeholder-product.svg';

/**
 * Reusable controller for the accessible <dialog id="quick-view-dialog"> modal,
 * connected to Cart & Wishlist actions with quantity validation.
 * @returns {(product: object) => void}
 */
export function createQuickViewController() {
  const dialog = document.getElementById('quick-view-dialog');
  if (!dialog) return () => {};

  const img = dialog.querySelector('#qv-image');
  const category = dialog.querySelector('#qv-category');
  const title = dialog.querySelector('#qv-title');
  const price = dialog.querySelector('#qv-price');
  const comparePrice = dialog.querySelector('#qv-compare-price');
  const desc = dialog.querySelector('#qv-description');
  const sku = dialog.querySelector('#qv-sku');
  const stock = dialog.querySelector('#qv-stock');
  const material = dialog.querySelector('#qv-material');
  const dimensions = dialog.querySelector('#qv-dimensions');
  const closeBtn = dialog.querySelector('#qv-close');

  const decBtn = dialog.querySelector('#qv-qty-dec');
  const qtyInput = dialog.querySelector('#qv-qty-input');
  const incBtn = dialog.querySelector('#qv-qty-inc');
  const addBtn = dialog.querySelector('#qv-add-btn');
  const wishBtn = dialog.querySelector('#qv-wishlist-btn');
  const feedbackEl = dialog.querySelector('#qv-feedback');
  const fullLink = dialog.querySelector('#qv-full-link');

  installDialogLightDismiss(dialog);

  let currentProduct = null;

  function setFeedback(message, isWarn = false) {
    if (!feedbackEl) return;
    feedbackEl.textContent = message;
    feedbackEl.classList.toggle('quick-view__feedback--warn', isWarn);
  }

  function syncWishlistBtn() {
    if (!wishBtn || !currentProduct) return;
    const saved = isInWishlist(currentProduct.id);
    wishBtn.setAttribute('aria-pressed', String(saved));
    wishBtn.textContent = saved ? '♥ Saved' : '♡ Save';
  }

  function getValidatedQty() {
    if (!qtyInput || !currentProduct) return 1;
    const raw = Number(qtyInput.value);
    if (!Number.isInteger(raw) || raw < 1) return 1;
    return Math.min(raw, Math.max(1, currentProduct.stock));
  }

  function syncQtyButtons() {
    if (!currentProduct || !qtyInput) return;
    const val = getValidatedQty();
    qtyInput.value = String(val);
    if (decBtn) decBtn.disabled = val <= 1 || currentProduct.stock <= 0;
    if (incBtn) incBtn.disabled = val >= currentProduct.stock || currentProduct.stock <= 0;
  }

  decBtn?.addEventListener('click', () => {
    if (!qtyInput || !currentProduct) return;
    const current = getValidatedQty();
    qtyInput.value = String(Math.max(1, current - 1));
    syncQtyButtons();
    setFeedback('');
  });

  incBtn?.addEventListener('click', () => {
    if (!qtyInput || !currentProduct) return;
    const current = getValidatedQty();
    if (current >= currentProduct.stock) {
      setFeedback(`Only ${currentProduct.stock} available in stock.`, true);
      return;
    }
    qtyInput.value = String(current + 1);
    syncQtyButtons();
    setFeedback('');
  });

  qtyInput?.addEventListener('change', () => {
    if (!currentProduct || !qtyInput) return;
    const raw = Number(qtyInput.value);
    if (!Number.isInteger(raw) || raw < 1) {
      qtyInput.value = '1';
      setFeedback('Quantity must be at least 1.', true);
    } else if (raw > currentProduct.stock) {
      qtyInput.value = String(currentProduct.stock);
      setFeedback(`Capped at available stock (${currentProduct.stock}).`, true);
    } else {
      setFeedback('');
    }
    syncQtyButtons();
  });

  addBtn?.addEventListener('click', () => {
    if (!currentProduct) return;
    const qty = getValidatedQty();
    const res = addToCart(currentProduct.id, qty);
    setFeedback(res.message, !res.ok || res.clamped);
  });

  wishBtn?.addEventListener('click', () => {
    if (!currentProduct) return;
    const res = toggleWishlist(currentProduct.id);
    syncWishlistBtn();
    if (res.ok) setFeedback(res.message, false);
  });

  window.addEventListener('shopsphere:wishlist-changed', syncWishlistBtn);

  closeBtn?.addEventListener('click', () => dialog.close());

  img?.addEventListener('error', () => {
    if (img.getAttribute('src') !== FALLBACK_IMAGE) {
      img.setAttribute('src', FALLBACK_IMAGE);
      img.classList.remove('quick-view__img--cutout');
    }
  });

  return (product) => {
    currentProduct = product;
    if (img) {
      img.setAttribute('src', product.image);
      img.setAttribute('alt', product.alt || product.name);
      img.classList.toggle('quick-view__img--cutout', Boolean(product.studioCutout));
    }
    if (category) category.textContent = product.category;
    if (title) title.textContent = product.name;
    if (price) price.textContent = formatCurrency(product.price);
    if (comparePrice) {
      if (product.compareAtPrice && product.compareAtPrice > product.price) {
        comparePrice.textContent = formatCurrency(product.compareAtPrice);
        comparePrice.hidden = false;
      } else {
        comparePrice.textContent = '';
        comparePrice.hidden = true;
      }
    }
    if (desc) desc.textContent = product.description;
    if (sku) sku.textContent = product.sku;
    if (stock) {
      if (product.stock === 0) {
        stock.textContent = 'Out of Stock';
      } else if (product.stock <= 5) {
        stock.textContent = `Low Stock (${product.stock} remaining)`;
      } else {
        stock.textContent = `In Stock (${product.stock} available)`;
      }
    }
    if (material) material.textContent = product.material;
    if (dimensions) dimensions.textContent = product.dimensions;
    if (fullLink) {
      fullLink.setAttribute('href', `./product.html?id=${encodeURIComponent(product.id)}`);
    }

    if (qtyInput) {
      qtyInput.value = '1';
      qtyInput.max = String(Math.max(1, product.stock));
      qtyInput.disabled = product.stock <= 0;
    }
    if (addBtn) {
      addBtn.disabled = product.stock <= 0;
      addBtn.textContent = product.stock > 0 ? 'Add to Bag' : 'Out of Stock';
    }
    setFeedback('');
    syncQtyButtons();
    syncWishlistBtn();

    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    }
  };
}
