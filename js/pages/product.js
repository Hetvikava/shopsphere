import {
  addToCart,
  getCatalogProducts,
  getProductById,
  isInWishlist,
  toggleWishlist,
} from '../core/store.js';
import { createElement, formatCurrency, getQueryParam } from '../core/utils.js';
import { initNavbar } from '../components/navbar.js';
import { initCartDrawer } from '../components/cart-drawer.js';
import { initWishlistDrawer } from '../components/wishlist-drawer.js';
import { renderProductCard } from '../components/product-card.js';
import { createQuickViewController } from '../components/quick-view.js';
import { showToast } from '../components/toast.js';

const FALLBACK_IMAGE = './assets/images/placeholder-product.svg';

function renderNotFound(container) {
  container.replaceChildren(
    createElement('div', { className: 'state-card', attrs: { role: 'status' } }, [
      createElement('div', { className: 'state-card__icon', attrs: { 'aria-hidden': 'true' }, text: '?' }),
      createElement('h1', { className: 'state-card__title', text: 'Product not found' }),
      createElement('p', {
        className: 'state-card__copy',
        text: 'This object may have been removed or the link may be incomplete. Browse our full catalog to discover available pieces.',
      }),
      createElement('a', {
        className: 'btn btn--primary btn--sm',
        text: 'Browse Catalog',
        attrs: { href: './catalog.html' },
      }),
    ])
  );
}

function initProductPage() {
  initNavbar();
  initCartDrawer();
  initWishlistDrawer();
  const openQuickView = createQuickViewController();

  const mainContainer = document.getElementById('pdp-container');
  const relatedSection = document.getElementById('related-section');
  const relatedGrid = document.getElementById('related-grid');
  const breadcrumbCat = document.getElementById('breadcrumb-category');
  const breadcrumbName = document.getElementById('breadcrumb-name');

  if (!mainContainer) return;

  const productId = getQueryParam('id');
  const product = productId ? getProductById(productId) : null;

  if (!product) {
    renderNotFound(mainContainer);
    if (relatedSection) relatedSection.hidden = true;
    return;
  }

  document.title = `${product.name} — ShopSphere`;
  if (breadcrumbCat) {
    breadcrumbCat.textContent = product.category;
    breadcrumbCat.setAttribute('href', `./catalog.html?category=${encodeURIComponent(product.category)}`);
  }
  if (breadcrumbName) breadcrumbName.textContent = product.name;

  const img = createElement('img', {
    className: product.studioCutout ? 'pdp-media__img pdp-media__img--cutout' : 'pdp-media__img',
    attrs: {
      src: product.image,
      alt: product.alt || product.name,
      width: '960',
      height: '1200',
      fetchpriority: 'high',
    },
  });
  img.addEventListener('error', () => {
    if (img.getAttribute('src') !== FALLBACK_IMAGE) {
      img.setAttribute('src', FALLBACK_IMAGE);
      img.classList.remove('pdp-media__img--cutout');
    }
  });

  const mediaBox = createElement('div', { className: 'pdp-media' }, [img]);

  let stockText = `In Stock (${product.stock} available)`;
  let stockClass = 'pdp-stock-pill';
  if (product.stock === 0) {
    stockText = 'Out of Stock';
    stockClass += ' pdp-stock-pill--out';
  } else if (product.stock <= 5) {
    stockText = `Low Stock — Only ${product.stock} remaining`;
    stockClass += ' pdp-stock-pill--low';
  }

  const pricingNodes = [
    createElement('span', { className: 'pdp-price', text: formatCurrency(product.price) }),
  ];
  if (product.compareAtPrice && product.compareAtPrice > product.price) {
    pricingNodes.push(
      createElement('span', { className: 'pdp-compare', text: formatCurrency(product.compareAtPrice) })
    );
  }

  // Purchase controls
  const decBtn = createElement('button', {
    className: 'qty-stepper__btn',
    text: '−',
    attrs: { type: 'button', 'aria-label': 'Decrease quantity', disabled: true },
  });
  const qtyInput = createElement('input', {
    className: 'qty-stepper__input',
    attrs: {
      type: 'number',
      min: '1',
      max: String(Math.max(1, product.stock)),
      step: '1',
      value: '1',
      inputmode: 'numeric',
      'aria-label': 'Quantity',
      disabled: product.stock <= 0,
    },
  });
  const incBtn = createElement('button', {
    className: 'qty-stepper__btn',
    text: '+',
    attrs: { type: 'button', 'aria-label': 'Increase quantity', disabled: product.stock <= 1 },
  });

  const addBtn = createElement('button', {
    className: 'btn btn--primary',
    text: product.stock > 0 ? 'Add to Bag' : 'Out of Stock',
    attrs: { type: 'button', disabled: product.stock <= 0 },
  });

  const wishBtn = createElement('button', {
    className: 'btn btn--secondary',
    attrs: { type: 'button', 'aria-pressed': String(isInWishlist(product.id)) },
  });

  const feedbackEl = createElement('p', {
    className: 'quick-view__feedback',
    attrs: { role: 'status', 'aria-live': 'polite' },
  });

  function syncWishBtn() {
    const saved = isInWishlist(product.id);
    wishBtn.setAttribute('aria-pressed', String(saved));
    wishBtn.textContent = saved ? '♥ Saved in Wishlist' : '♡ Save to Wishlist';
  }
  syncWishBtn();

  function getSafeQty() {
    const raw = Number(qtyInput.value);
    if (!Number.isInteger(raw) || raw < 1) return 1;
    return Math.min(raw, Math.max(1, product.stock));
  }

  function syncStepper() {
    const val = getSafeQty();
    qtyInput.value = String(val);
    decBtn.disabled = val <= 1 || product.stock <= 0;
    incBtn.disabled = val >= product.stock || product.stock <= 0;
  }

  decBtn.addEventListener('click', () => {
    qtyInput.value = String(Math.max(1, getSafeQty() - 1));
    syncStepper();
    feedbackEl.textContent = '';
  });

  incBtn.addEventListener('click', () => {
    const cur = getSafeQty();
    if (cur >= product.stock) {
      feedbackEl.textContent = `Only ${product.stock} available in stock.`;
      feedbackEl.classList.add('quick-view__feedback--warn');
      return;
    }
    qtyInput.value = String(cur + 1);
    syncStepper();
    feedbackEl.textContent = '';
  });

  qtyInput.addEventListener('change', () => {
    const raw = Number(qtyInput.value);
    if (!Number.isInteger(raw) || raw < 1) {
      qtyInput.value = '1';
      feedbackEl.textContent = 'Quantity must be at least 1.';
      feedbackEl.classList.add('quick-view__feedback--warn');
    } else if (raw > product.stock) {
      qtyInput.value = String(product.stock);
      feedbackEl.textContent = `Capped at available stock (${product.stock}).`;
      feedbackEl.classList.add('quick-view__feedback--warn');
    } else {
      feedbackEl.textContent = '';
    }
    syncStepper();
  });

  addBtn.addEventListener('click', () => {
    const res = addToCart(product.id, getSafeQty());
    feedbackEl.textContent = res.message;
    feedbackEl.classList.toggle('quick-view__feedback--warn', !res.ok || res.clamped);
    showToast(res.message, { variant: !res.ok || res.clamped ? 'warning' : 'success' });
  });

  wishBtn.addEventListener('click', () => {
    const res = toggleWishlist(product.id);
    syncWishBtn();
    if (res.ok) showToast(res.message, { variant: 'info' });
  });

  window.addEventListener('shopsphere:wishlist-changed', syncWishBtn);

  const infoBox = createElement('div', { className: 'pdp-info' }, [
    createElement('div', { className: 'pdp-meta-row' }, [
      createElement('span', { className: 'eyebrow', text: product.category }),
      createElement('span', {
        className: 'pdp-rating',
        text: `★ ${Number(product.rating).toFixed(1)} (${product.reviewCount} reviews)`,
      }),
    ]),
    createElement('h1', { className: 'pdp-title', text: product.name }),
    createElement('div', { className: 'pdp-pricing' }, pricingNodes),
    createElement('span', { className: stockClass, text: stockText }),
    createElement('p', { className: 'pdp-description', text: product.description }),
    createElement('div', { className: 'pdp-purchase' }, [
      createElement('div', { className: 'qty-stepper' }, [decBtn, qtyInput, incBtn]),
      addBtn,
      wishBtn,
    ]),
    feedbackEl,
    createElement('dl', { className: 'pdp-specs' }, [
      createElement('div', { className: 'pdp-spec-row' }, [
        createElement('dt', { text: 'SKU' }),
        createElement('dd', { text: product.sku }),
      ]),
      createElement('div', { className: 'pdp-spec-row' }, [
        createElement('dt', { text: 'Material' }),
        createElement('dd', { text: product.material }),
      ]),
      createElement('div', { className: 'pdp-spec-row' }, [
        createElement('dt', { text: 'Dimensions' }),
        createElement('dd', { text: product.dimensions }),
      ]),
      createElement('div', { className: 'pdp-spec-row' }, [
        createElement('dt', { text: 'Shipping' }),
        createElement('dd', { text: 'Complimentary over $150 • Plastic-free packaging' }),
      ]),
    ]),
  ]);

  mainContainer.replaceChildren(createElement('div', { className: 'pdp-grid' }, [mediaBox, infoBox]));

  // Related products from same category
  if (relatedGrid && relatedSection) {
    const { products } = getCatalogProducts();
    const related = products
      .filter((p) => p.category === product.category && p.id !== product.id)
      .slice(0, 3);

    if (related.length === 0) {
      relatedSection.hidden = true;
    } else {
      relatedSection.hidden = false;
      const frag = document.createDocumentFragment();
      for (const rel of related) {
        frag.append(renderProductCard(rel, openQuickView));
      }
      relatedGrid.replaceChildren(frag);
    }
  }

  const yearEl = document.getElementById('current-year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
}

initProductPage();
