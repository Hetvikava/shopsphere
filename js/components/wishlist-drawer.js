import {
  getWishlistProducts,
  moveWishlistToCart,
  toggleWishlist,
} from '../core/store.js';
import { createElement, formatCurrency, installDialogLightDismiss } from '../core/utils.js';

const FALLBACK_IMAGE = './assets/images/placeholder-product.svg';

function buildWishlistDialogMarkup() {
  const closeBtn = createElement('button', {
    className: 'drawer__close',
    text: '×',
    attrs: {
      type: 'button',
      id: 'wishlist-close-btn',
      'aria-label': 'Close wishlist',
      autofocus: true,
    },
  });

  const header = createElement('div', { className: 'drawer__header' }, [
    createElement('div', {}, [
      createElement('h1', { className: 'drawer__title', attrs: { id: 'wishlist-drawer-title' } }, [
        'Saved Wishlist ',
        createElement('span', { className: 'drawer__count', attrs: { id: 'wishlist-drawer-count' }, text: '(0)' }),
      ]),
    ]),
    closeBtn,
  ]);

  const feedback = createElement('p', {
    className: 'drawer__feedback',
    attrs: { id: 'wishlist-feedback', role: 'status', 'aria-live': 'polite', hidden: true },
  });

  const body = createElement('div', {
    className: 'drawer__body',
    attrs: { id: 'wishlist-drawer-body' },
  });

  const dialog = createElement('dialog', {
    className: 'drawer-dialog',
    attrs: {
      id: 'wishlist-drawer',
      'aria-labelledby': 'wishlist-drawer-title',
      closedby: 'any',
    },
  }, [header, feedback, body]);

  document.body.append(dialog);
  installDialogLightDismiss(dialog);
  return dialog;
}

/**
 * Initialize persistent Wishlist Drawer and header badge synchronization.
 */
export function initWishlistDrawer() {
  const existing = document.getElementById('wishlist-drawer');
  const dialog = existing || buildWishlistDialogMarkup();

  const openBtns = Array.from(document.querySelectorAll('[data-open-wishlist]'));
  const badgeEls = Array.from(document.querySelectorAll('[data-wishlist-badge]'));

  const closeBtn = dialog.querySelector('#wishlist-close-btn');
  const countEl = dialog.querySelector('#wishlist-drawer-count');
  const feedbackEl = dialog.querySelector('#wishlist-feedback');
  const bodyEl = dialog.querySelector('#wishlist-drawer-body');

  let feedbackTimer;
  function showWishlistFeedback(message, isInfo = true) {
    if (!feedbackEl) return;
    clearTimeout(feedbackTimer);
    feedbackEl.textContent = message;
    feedbackEl.classList.toggle('drawer__feedback--info', isInfo);
    feedbackEl.hidden = false;
    feedbackTimer = setTimeout(() => {
      feedbackEl.hidden = true;
    }, 3200);
  }

  function renderWishlist() {
    const items = getWishlistProducts();

    for (const badge of badgeEls) {
      badge.textContent = String(items.length);
      badge.hidden = items.length === 0;
    }

    if (countEl) {
      countEl.textContent = `(${items.length})`;
    }

    if (!bodyEl) return;

    if (items.length === 0) {
      const browseBtn = createElement('a', {
        className: 'btn btn--primary btn--sm',
        text: 'Explore Catalog',
        attrs: { href: './catalog.html' },
      });
      browseBtn.addEventListener('click', () => {
        if (window.location.pathname.endsWith('catalog.html')) {
          dialog.close();
        }
      });

      bodyEl.replaceChildren(
        createElement('div', { className: 'drawer-empty' }, [
          createElement('div', { className: 'drawer-empty__icon', attrs: { 'aria-hidden': 'true' } }, [
            createElement('span', { text: '♡' }),
          ]),
          createElement('h2', { className: 'drawer-empty__title', text: 'Your wishlist is empty' }),
          createElement('p', {
            className: 'drawer-empty__copy',
            text: 'Tap the heart icon on any product card to save pieces for later.',
          }),
          browseBtn,
        ])
      );
      return;
    }

    const list = createElement('ul', { className: 'drawer__list' });

    for (const product of items) {
      const imgClasses = product.studioCutout
        ? 'drawer-item__img drawer-item__img--cutout'
        : 'drawer-item__img';

      const img = createElement('img', {
        className: imgClasses,
        attrs: {
          src: product.image,
          alt: product.alt || product.name,
          width: '160',
          height: '200',
        },
      });
      img.addEventListener('error', () => {
        if (img.getAttribute('src') !== FALLBACK_IMAGE) {
          img.setAttribute('src', FALLBACK_IMAGE);
        }
      });

      const removeBtn = createElement('button', {
        className: 'drawer-item__remove',
        text: 'Remove',
        attrs: { type: 'button', 'aria-label': `Remove ${product.name} from wishlist` },
      });
      removeBtn.addEventListener('click', () => {
        toggleWishlist(product.id);
        showWishlistFeedback(`Removed ${product.name} from wishlist.`);
      });

      const moveBtn = createElement('button', {
        className: 'btn btn--primary btn--sm',
        text: product.stock > 0 ? 'Move to Bag' : 'Out of Stock',
        attrs: {
          type: 'button',
          disabled: product.stock <= 0,
        },
      });
      moveBtn.addEventListener('click', () => {
        const res = moveWishlistToCart(product.id);
        showWishlistFeedback(res.message, res.ok);
      });

      const itemNode = createElement('li', {
        className: 'drawer-item',
        dataset: { productId: product.id },
      }, [
        createElement('div', { className: 'drawer-item__media' }, [img]),
        createElement('div', { className: 'drawer-item__content' }, [
          createElement('div', { className: 'drawer-item__top' }, [
            createElement('h2', { className: 'drawer-item__title' }, [
              createElement('a', {
                text: product.name,
                attrs: { href: `./product.html?id=${encodeURIComponent(product.id)}` },
              }),
            ]),
            removeBtn,
          ]),
          createElement('p', {
            className: 'drawer-item__meta',
            text: `${product.category} • ${formatCurrency(product.price)}`,
          }),
          createElement('div', { className: 'wishlist-item__actions' }, [moveBtn]),
        ]),
      ]);

      list.append(itemNode);
    }

    bodyEl.replaceChildren(list);
  }

  for (const btn of openBtns) {
    btn.addEventListener('click', () => {
      if (feedbackEl) feedbackEl.hidden = true;
      renderWishlist();
      dialog.showModal();
    });
  }

  closeBtn?.addEventListener('click', () => dialog.close());

  window.addEventListener('shopsphere:wishlist-changed', renderWishlist);
  window.addEventListener('storage', (e) => {
    if (e.key === 'shopsphere_v1_wishlist') renderWishlist();
  });

  renderWishlist();
}
