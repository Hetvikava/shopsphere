import { addToCart, isInWishlist, toggleWishlist } from '../core/store.js';
import { createElement, formatCurrency } from '../core/utils.js';
import { showToast } from './toast.js';

const FALLBACK_IMAGE = './assets/images/placeholder-product.svg';

function createHeartSvg() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '17');
  svg.setAttribute('height', '17');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.9');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute(
    'd',
    'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z'
  );
  svg.append(path);
  return svg;
}

/**
 * Render a reusable, accessible ShopSphere product card connected to Cart & Wishlist.
 * @param {object} product
 * @param {(product: object) => void} [onSelect]
 * @returns {HTMLElement}
 */
export function renderProductCard(product, onSelect) {
  const badges = [];
  if (product.stock === 0) {
    badges.push(createElement('span', { className: 'badge badge--out', text: 'Out of Stock' }));
  } else if (product.stock > 0 && product.stock <= 5) {
    badges.push(createElement('span', { className: 'badge badge--low', text: `Only ${product.stock} left` }));
  }

  if (product.badge && product.stock !== 0) {
    const variant = product.badgeType === 'sale' ? 'badge--sale' : 'badge--new';
    badges.push(createElement('span', { className: `badge ${variant}`, text: product.badge }));
  }

  const imgClasses = product.studioCutout
    ? 'product-card__img product-card__img--cutout'
    : 'product-card__img';

  const img = createElement('img', {
    className: imgClasses,
    attrs: {
      src: product.image,
      alt: product.alt || product.name,
      width: '800',
      height: '1000',
      loading: 'lazy',
      decoding: 'async',
    },
  });

  img.addEventListener('error', () => {
    if (img.getAttribute('src') !== FALLBACK_IMAGE) {
      img.setAttribute('src', FALLBACK_IMAGE);
      img.classList.remove('product-card__img--cutout');
    }
  });

  const saved = isInWishlist(product.id);
  const wishlistBtn = createElement('button', {
    className: 'product-card__wishlist-btn',
    attrs: {
      type: 'button',
      'aria-pressed': String(saved),
      'aria-label': saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`,
      'data-wishlist-id': product.id,
    },
  }, [createHeartSvg()]);

  wishlistBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    const res = toggleWishlist(product.id);
    if (res.ok) {
      showToast(res.message, { variant: 'info' });
    }
  });

  const mediaChildren = [img, wishlistBtn];
  if (badges.length > 0) {
    mediaChildren.push(createElement('div', { className: 'product-card__badges' }, badges));
  }

  const media = createElement('div', { className: 'product-card__media' }, mediaChildren);

  const meta = createElement('div', { className: 'product-card__meta' }, [
    createElement('span', { className: 'product-card__category', text: product.category }),
    createElement('span', {
      className: 'product-card__rating',
      attrs: { 'aria-label': `Rated ${product.rating} out of 5` },
      text: `★ ${Number(product.rating).toFixed(1)}`,
    }),
  ]);

  const titleLink = createElement('a', {
    className: 'product-card__title-link',
    text: product.name,
    attrs: {
      href: `./product.html?id=${encodeURIComponent(product.id)}`,
      'aria-label': `View details for ${product.name}`,
    },
  });

  const title = createElement('h3', { className: 'product-card__title' }, [titleLink]);

  const description = createElement('p', {
    className: 'product-card__description',
    text: product.description,
  });

  const pricingChildren = [
    createElement('span', {
      className: 'product-card__price',
      text: formatCurrency(product.price),
    }),
  ];

  if (product.compareAtPrice && product.compareAtPrice > product.price) {
    pricingChildren.push(
      createElement('span', {
        className: 'product-card__compare',
        attrs: { 'aria-label': `Original price ${formatCurrency(product.compareAtPrice)}` },
        text: formatCurrency(product.compareAtPrice),
      })
    );
  }

  const addBtn = createElement('button', {
    className: 'product-card__add-btn',
    text: product.stock > 0 ? 'Add to Bag' : 'Out of Stock',
    attrs: {
      type: 'button',
      disabled: product.stock <= 0,
      'aria-label': product.stock > 0 ? `Add ${product.name} to bag` : `${product.name} is out of stock`,
    },
  });

  let resetLabelTimer;
  addBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    const res = addToCart(product.id, 1);
    if (res.ok) {
      clearTimeout(resetLabelTimer);
      addBtn.textContent = 'Added ✓';
      showToast(res.message, { variant: res.clamped ? 'warning' : 'success' });
      resetLabelTimer = setTimeout(() => {
        addBtn.textContent = 'Add to Bag';
      }, 1100);
    } else {
      showToast(res.message, { variant: 'warning' });
    }
  });

  const actionNodes = [];
  if (typeof onSelect === 'function') {
    const quickViewBtn = createElement('button', {
      className: 'product-card__qv-btn',
      text: 'Quick View',
      attrs: {
        type: 'button',
        'aria-label': `Quick view ${product.name}`,
      },
    });
    quickViewBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      onSelect(product);
    });
    actionNodes.push(quickViewBtn);
  }
  actionNodes.push(addBtn);

  const footer = createElement('div', { className: 'product-card__footer' }, [
    createElement('div', { className: 'product-card__pricing' }, pricingChildren),
    createElement('div', { className: 'product-card__actions' }, actionNodes),
  ]);

  const body = createElement('div', { className: 'product-card__body' }, [
    meta,
    title,
    description,
    footer,
  ]);

  return createElement(
    'article',
    {
      className: 'product-card',
      dataset: { category: product.category, productId: product.id },
    },
    [media, body]
  );
}

// Sync wishlist heart button states across all visible cards whenever wishlist changes
window.addEventListener('shopsphere:wishlist-changed', () => {
  for (const btn of document.querySelectorAll('.product-card__wishlist-btn[data-wishlist-id]')) {
    const id = btn.dataset.wishlistId;
    const saved = isInWishlist(id);
    btn.setAttribute('aria-pressed', String(saved));
    const cardTitle = btn.closest('.product-card')?.querySelector('.product-card__title-link')?.textContent;
    if (cardTitle) {
      btn.setAttribute(
        'aria-label',
        saved ? `Remove ${cardTitle} from wishlist` : `Save ${cardTitle} to wishlist`
      );
    }
  }
});
