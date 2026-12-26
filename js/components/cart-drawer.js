import {
  FREE_SHIPPING_THRESHOLD,
  clearCart,
  getCartSummary,
  removeFromCart,
  updateCartQuantity,
} from '../core/store.js';
import { createElement, formatCurrency, installDialogLightDismiss } from '../core/utils.js';
import { showToast } from './toast.js';

const FALLBACK_IMAGE = './assets/images/placeholder-product.svg';

function buildCartDialogMarkup() {
  const closeBtn = createElement('button', {
    className: 'drawer__close',
    text: '×',
    attrs: {
      type: 'button',
      id: 'cart-close-btn',
      'aria-label': 'Close shopping bag',
      autofocus: true,
    },
  });

  const header = createElement('div', { className: 'drawer__header' }, [
    createElement('div', {}, [
      createElement('h1', { className: 'drawer__title', attrs: { id: 'cart-drawer-title' } }, [
        'Shopping Bag ',
        createElement('span', { className: 'drawer__count', attrs: { id: 'cart-drawer-count' }, text: '(0)' }),
      ]),
    ]),
    closeBtn,
  ]);

  const shippingBar = createElement('div', {
    className: 'drawer__shipping',
    attrs: { id: 'cart-shipping-banner' },
  }, [
    createElement('p', { className: 'drawer__shipping-text', attrs: { id: 'cart-shipping-text' } }),
    createElement('div', { className: 'drawer__shipping-track', attrs: { 'aria-hidden': 'true' } }, [
      createElement('div', { className: 'drawer__shipping-fill', attrs: { id: 'cart-shipping-fill' } }),
    ]),
  ]);

  const feedback = createElement('p', {
    className: 'drawer__feedback',
    attrs: { id: 'cart-feedback', role: 'status', 'aria-live': 'polite', hidden: true },
  });

  const body = createElement('div', {
    className: 'drawer__body',
    attrs: { id: 'cart-drawer-body' },
  });

  const clearBtn = createElement('button', {
    className: 'drawer__clear-btn',
    text: 'Clear Shopping Bag',
    attrs: { type: 'button', id: 'cart-clear-btn' },
  });

  const checkoutBtn = createElement('a', {
    className: 'btn btn--primary',
    text: 'Proceed to Simulated Checkout',
    attrs: { href: './checkout.html', id: 'cart-checkout-btn' },
  });

  const footer = createElement('div', {
    className: 'drawer__footer',
    attrs: { id: 'cart-drawer-footer', hidden: true },
  }, [
    createElement('dl', { className: 'drawer-summary' }, [
      createElement('div', { className: 'drawer-summary__row' }, [
        createElement('dt', { text: 'Subtotal' }),
        createElement('dd', { attrs: { id: 'cart-subtotal' }, text: '$0' }),
      ]),
      createElement('div', { className: 'drawer-summary__row' }, [
        createElement('dt', { text: 'Shipping' }),
        createElement('dd', { attrs: { id: 'cart-shipping' }, text: '$0' }),
      ]),
      createElement('div', { className: 'drawer-summary__row' }, [
        createElement('dt', { text: 'Estimated Tax (8%)' }),
        createElement('dd', { attrs: { id: 'cart-tax' }, text: '$0' }),
      ]),
      createElement('div', { className: 'drawer-summary__row drawer-summary__row--total' }, [
        createElement('dt', { text: 'Total' }),
        createElement('dd', { attrs: { id: 'cart-total' }, text: '$0' }),
      ]),
    ]),
    createElement('div', { className: 'drawer__actions' }, [checkoutBtn, clearBtn]),
  ]);

  const dialog = createElement('dialog', {
    className: 'drawer-dialog',
    attrs: {
      id: 'cart-drawer',
      'aria-labelledby': 'cart-drawer-title',
      closedby: 'any',
    },
  }, [header, shippingBar, feedback, body, footer]);

  const confirmClearDialog = createElement('dialog', {
    className: 'confirm-dialog',
    attrs: {
      id: 'cart-clear-confirm',
      'aria-labelledby': 'cart-clear-title',
      closedby: 'any',
    },
  }, [
    createElement('div', { className: 'confirm-dialog__header' }, [
      createElement('h2', { className: 'confirm-dialog__title', attrs: { id: 'cart-clear-title' }, text: 'Clear Shopping Bag?' }),
    ]),
    createElement('div', { className: 'confirm-dialog__body' }, [
      createElement('p', { text: 'All items in your shopping bag will be removed. This cannot be undone.' }),
      createElement('div', { className: 'confirm-dialog__footer' }, [
        createElement('button', {
          className: 'btn btn--secondary btn--sm',
          text: 'Cancel',
          attrs: { type: 'button', id: 'cart-clear-cancel', autofocus: true },
        }),
        createElement('button', {
          className: 'btn btn--primary btn--sm',
          text: 'Clear Bag',
          attrs: { type: 'button', id: 'cart-clear-confirm-btn', style: 'background-color: var(--color-danger);' },
        }),
      ]),
    ]),
  ]);

  document.body.append(dialog, confirmClearDialog);
  installDialogLightDismiss(dialog);
  installDialogLightDismiss(confirmClearDialog);
  return dialog;
}

/**
 * Initialize persistent Cart Drawer and header badge synchronization.
 */
export function initCartDrawer() {
  const existing = document.getElementById('cart-drawer');
  const dialog = existing || buildCartDialogMarkup();

  const openBtns = Array.from(document.querySelectorAll('[data-open-cart]'));
  const badgeEls = Array.from(document.querySelectorAll('[data-cart-badge]'));

  const closeBtn = dialog.querySelector('#cart-close-btn');
  const countEl = dialog.querySelector('#cart-drawer-count');
  const shippingBanner = dialog.querySelector('#cart-shipping-banner');
  const shippingText = dialog.querySelector('#cart-shipping-text');
  const shippingFill = dialog.querySelector('#cart-shipping-fill');
  const feedbackEl = dialog.querySelector('#cart-feedback');
  const bodyEl = dialog.querySelector('#cart-drawer-body');
  const footerEl = dialog.querySelector('#cart-drawer-footer');
  const subtotalEl = dialog.querySelector('#cart-subtotal');
  const shippingEl = dialog.querySelector('#cart-shipping');
  const taxEl = dialog.querySelector('#cart-tax');
  const totalEl = dialog.querySelector('#cart-total');
  const clearBtn = dialog.querySelector('#cart-clear-btn');
  const checkoutBtn = dialog.querySelector('#cart-checkout-btn');

  let feedbackTimer;
  function showDrawerFeedback(message, isInfo = false) {
    if (!feedbackEl) return;
    clearTimeout(feedbackTimer);
    feedbackEl.textContent = message;
    feedbackEl.classList.toggle('drawer__feedback--info', isInfo);
    feedbackEl.hidden = false;
    feedbackTimer = setTimeout(() => {
      feedbackEl.hidden = true;
    }, 3500);
  }

  function renderCart() {
    const summary = getCartSummary();

    for (const badge of badgeEls) {
      badge.textContent = String(summary.itemCount);
      badge.hidden = summary.itemCount === 0;
    }

    if (countEl) {
      countEl.textContent = `(${summary.itemCount})`;
    }

    // Shipping threshold bar
    if (shippingBanner && shippingText && shippingFill) {
      shippingBanner.hidden = summary.itemCount === 0;
      const pct = Math.min(100, Math.round((summary.subtotal / FREE_SHIPPING_THRESHOLD) * 100));
      shippingFill.style.setProperty('--progress', `${pct}%`);
      shippingText.textContent =
        summary.freeShippingRemaining > 0
          ? `Add ${formatCurrency(summary.freeShippingRemaining)} more for complimentary shipping`
          : 'You unlocked complimentary carbon-neutral shipping!';
    }

    if (!bodyEl || !footerEl) return;

    if (summary.items.length === 0) {
      footerEl.hidden = true;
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
            createElement('span', { text: '◻' }),
          ]),
          createElement('h2', { className: 'drawer-empty__title', text: 'Your shopping bag is empty' }),
          createElement('p', {
            className: 'drawer-empty__copy',
            text: 'Explore our curated collection of objects and add your favorites to begin.',
          }),
          browseBtn,
        ])
      );
      return;
    }

    footerEl.hidden = false;
    const list = createElement('ul', { className: 'drawer__list' });

    for (const entry of summary.items) {
      const { product, quantity, lineTotal } = entry;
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
        attrs: { type: 'button', 'aria-label': `Remove ${product.name} from bag` },
      });
      removeBtn.addEventListener('click', () => {
        removeFromCart(product.id);
        showDrawerFeedback(`Removed ${product.name} from your bag.`, true);
      });

      const decBtn = createElement('button', {
        className: 'qty-stepper__btn',
        text: '−',
        attrs: {
          type: 'button',
          'aria-label': `Decrease quantity of ${product.name}`,
          disabled: quantity <= 1,
        },
      });

      const qtyInput = createElement('input', {
        className: 'qty-stepper__input',
        attrs: {
          type: 'number',
          min: '1',
          max: String(product.stock),
          step: '1',
          value: String(quantity),
          'aria-label': `Quantity for ${product.name}`,
          inputmode: 'numeric',
        },
      });

      const incBtn = createElement('button', {
        className: 'qty-stepper__btn',
        text: '+',
        attrs: {
          type: 'button',
          'aria-label': `Increase quantity of ${product.name}`,
          disabled: quantity >= product.stock,
        },
      });

      decBtn.addEventListener('click', () => {
        const res = updateCartQuantity(product.id, quantity - 1);
        if (!res.ok) showDrawerFeedback(res.message);
      });

      incBtn.addEventListener('click', () => {
        if (quantity >= product.stock) {
          showDrawerFeedback(`Only ${product.stock} available in stock.`);
          return;
        }
        const res = updateCartQuantity(product.id, quantity + 1);
        if (res.clamped || !res.ok) showDrawerFeedback(res.message);
      });

      qtyInput.addEventListener('change', () => {
        const raw = qtyInput.value.trim();
        const parsed = Number(raw);
        if (raw === '' || !Number.isInteger(parsed) || parsed < 1) {
          qtyInput.value = String(quantity);
          showDrawerFeedback('Quantity must be a whole number of at least 1.');
          return;
        }
        const res = updateCartQuantity(product.id, parsed);
        if (res.clamped || !res.ok) {
          showDrawerFeedback(res.message);
        }
      });

      const itemTitle = createElement('h2', { className: 'drawer-item__title' }, [
        createElement('a', {
          text: product.name,
          attrs: { href: `./product.html?id=${encodeURIComponent(product.id)}` },
        }),
      ]);

      const itemNode = createElement('li', {
        className: 'drawer-item',
        dataset: { productId: product.id },
      }, [
        createElement('div', { className: 'drawer-item__media' }, [img]),
        createElement('div', { className: 'drawer-item__content' }, [
          createElement('div', { className: 'drawer-item__top' }, [
            itemTitle,
            removeBtn,
          ]),
          createElement('p', {
            className: 'drawer-item__meta',
            text: `${formatCurrency(product.price)} each • ${product.stock} in stock`,
          }),
          createElement('div', { className: 'drawer-item__bottom' }, [
            createElement('div', { className: 'qty-stepper' }, [decBtn, qtyInput, incBtn]),
            createElement('span', { className: 'drawer-item__line-total', text: formatCurrency(lineTotal) }),
          ]),
        ]),
      ]);

      list.append(itemNode);
    }

    bodyEl.replaceChildren(list);

    if (subtotalEl) subtotalEl.textContent = formatCurrency(summary.subtotal);
    if (shippingEl) {
      shippingEl.textContent = summary.shipping === 0 ? 'Complimentary' : formatCurrency(summary.shipping);
    }
    if (taxEl) taxEl.textContent = formatCurrency(summary.tax);
    if (totalEl) totalEl.textContent = formatCurrency(summary.total);
  }

  for (const btn of openBtns) {
    btn.addEventListener('click', () => {
      if (feedbackEl) feedbackEl.hidden = true;
      renderCart();
      dialog.showModal();
    });
  }

  closeBtn?.addEventListener('click', () => dialog.close());

  const clearConfirmDialog = document.getElementById('cart-clear-confirm');
  const clearCancelBtn = document.getElementById('cart-clear-cancel');
  const clearConfirmActionBtn = document.getElementById('cart-clear-confirm-btn');

  clearBtn?.addEventListener('click', () => {
    if (clearConfirmDialog && typeof clearConfirmDialog.showModal === 'function') {
      clearConfirmDialog.showModal();
    } else {
      clearCart();
      showDrawerFeedback('Shopping bag cleared.', true);
    }
  });

  clearCancelBtn?.addEventListener('click', () => clearConfirmDialog?.close());

  clearConfirmActionBtn?.addEventListener('click', () => {
    clearConfirmDialog?.close();
    clearCart();
    showDrawerFeedback('Shopping bag cleared.', true);
  });

  checkoutBtn?.addEventListener('click', () => {
    dialog.close();
  });

  window.addEventListener('shopsphere:cart-changed', renderCart);
  window.addEventListener('storage', (e) => {
    if (e.key === 'shopsphere_v1_cart' || e.key === 'shopsphere_v1_products') {
      renderCart();
    }
  });

  renderCart();
}
