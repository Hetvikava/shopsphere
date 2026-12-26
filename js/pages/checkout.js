import {
  calculateCheckoutTotals,
  getOrderById,
  placeDemoOrder,
} from '../core/store.js';
import { createElement, formatCurrency, getQueryParam, setQueryParams } from '../core/utils.js';
import { bindFormValidation } from '../core/validators.js';
import { initNavbar } from '../components/navbar.js';
import { initCartDrawer } from '../components/cart-drawer.js';
import { initWishlistDrawer } from '../components/wishlist-drawer.js';

const FALLBACK_IMAGE = './assets/images/placeholder-product.svg';

function buildSummaryItemRow(item) {
  const product = item.product || item;
  const img = createElement('img', {
    className: product.studioCutout ? 'summary-item__img summary-item__img--cutout' : 'summary-item__img',
    attrs: {
      src: product.image,
      alt: product.name,
      width: '80',
      height: '100',
    },
  });
  img.addEventListener('error', () => {
    if (img.getAttribute('src') !== FALLBACK_IMAGE) img.setAttribute('src', FALLBACK_IMAGE);
  });

  const unitPrice = product.price ?? item.unitPrice;
  const lineTotal = item.lineTotal ?? unitPrice * item.quantity;

  return createElement('li', { className: 'summary-item' }, [
    createElement('div', { className: 'summary-item__media' }, [img]),
    createElement('div', {}, [
      createElement('p', { className: 'summary-item__name', text: product.name }),
      createElement('p', {
        className: 'summary-item__qty',
        text: `Qty ${item.quantity} × ${formatCurrency(unitPrice)}`,
      }),
    ]),
    createElement('span', { className: 'summary-item__total', text: formatCurrency(lineTotal) }),
  ]);
}

function renderOrderConfirmation(container, order) {
  const formattedDate = new Date(order.createdAt).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const itemsList = createElement('ul', { className: 'summary-items' });
  for (const item of order.items) {
    itemsList.append(buildSummaryItemRow(item));
  }

  const summaryRows = [
    createElement('div', { className: 'drawer-summary__row' }, [
      createElement('dt', { text: 'Subtotal' }),
      createElement('dd', { text: formatCurrency(order.subtotal) }),
    ]),
  ];

  if (order.discount > 0) {
    summaryRows.push(
      createElement('div', { className: 'drawer-summary__row' }, [
        createElement('dt', { text: `Promo (${order.promoCode})` }),
        createElement('dd', { text: `−${formatCurrency(order.discount)}` }),
      ])
    );
  }

  summaryRows.push(
    createElement('div', { className: 'drawer-summary__row' }, [
      createElement('dt', { text: 'Shipping' }),
      createElement('dd', { text: order.shipping === 0 ? 'Complimentary' : formatCurrency(order.shipping) }),
    ]),
    createElement('div', { className: 'drawer-summary__row' }, [
      createElement('dt', { text: 'Estimated Tax (8%)' }),
      createElement('dd', { text: formatCurrency(order.tax) }),
    ]),
    createElement('div', { className: 'drawer-summary__row drawer-summary__row--total' }, [
      createElement('dt', { text: 'Total (Simulated)' }),
      createElement('dd', { text: formatCurrency(order.total) }),
    ])
  );

  const card = createElement('div', { className: 'confirmation-card' }, [
    createElement('span', { className: 'confirmation-badge', text: '✓ Demo Order Confirmed' }),
    createElement('div', {}, [
      createElement('h1', { className: 'page-header__title', text: `Thank you, ${order.customerName}` }),
      createElement('p', {
        className: 'page-header__subtitle',
        text: 'Your simulated order has been recorded locally and inventory levels have been updated. No real payment was charged.',
      }),
    ]),
    createElement('div', { className: 'confirmation-meta' }, [
      createElement('div', {}, [
        createElement('p', { className: 'confirmation-meta__label', text: 'Order Reference' }),
        createElement('p', { className: 'confirmation-meta__value', text: order.id }),
      ]),
      createElement('div', {}, [
        createElement('p', { className: 'confirmation-meta__label', text: 'Placed On' }),
        createElement('p', { className: 'confirmation-meta__value', text: formattedDate }),
      ]),
      createElement('div', {}, [
        createElement('p', { className: 'confirmation-meta__label', text: 'Status' }),
        createElement('p', { className: 'confirmation-meta__value', text: order.status }),
      ]),
      createElement('div', {}, [
        createElement('p', { className: 'confirmation-meta__label', text: 'Payment Method' }),
        createElement('p', { className: 'confirmation-meta__value', text: order.paymentMethod }),
      ]),
    ]),
    createElement('div', {}, [
      createElement('h2', { className: 'checkout-card__title', text: 'Items Ordered' }),
      itemsList,
    ]),
    createElement('dl', { className: 'drawer-summary' }, summaryRows),
    createElement('div', { className: 'confirmation-actions' }, [
      createElement('a', {
        className: 'btn btn--primary',
        text: 'View Order History',
        attrs: { href: './orders.html' },
      }),
      createElement('a', {
        className: 'btn btn--secondary',
        text: 'Continue Shopping',
        attrs: { href: './catalog.html' },
      }),
    ]),
  ]);

  container.replaceChildren(card);
}

function initCheckoutPage() {
  initNavbar();
  initCartDrawer();
  initWishlistDrawer();

  const workspace = document.getElementById('checkout-workspace');
  const form = document.getElementById('checkout-form');
  const emptyView = document.getElementById('checkout-empty');
  const summaryItemsEl = document.getElementById('checkout-summary-items');
  const promoInput = document.getElementById('promo-input');
  const promoApplyBtn = document.getElementById('promo-apply-btn');
  const promoFeedbackEl = document.getElementById('promo-feedback');
  const discountRowEl = document.getElementById('summary-discount-row');
  const discountValEl = document.getElementById('summary-discount');
  const subtotalEl = document.getElementById('summary-subtotal');
  const shippingEl = document.getElementById('summary-shipping');
  const taxEl = document.getElementById('summary-tax');
  const totalEl = document.getElementById('summary-total');
  const submitErrorEl = document.getElementById('checkout-submit-error');

  let activePromo = '';

  const orderIdParam = getQueryParam('order');
  if (orderIdParam && workspace) {
    const existingOrder = getOrderById(orderIdParam);
    if (existingOrder) {
      renderOrderConfirmation(workspace, existingOrder);
      return;
    }
  }

  function renderSummary() {
    const totals = calculateCheckoutTotals(activePromo);
    if (!workspace || !emptyView) return;

    if (totals.itemCount === 0) {
      workspace.hidden = true;
      emptyView.hidden = false;
      return;
    }

    workspace.hidden = false;
    emptyView.hidden = true;

    if (summaryItemsEl) {
      const frag = document.createDocumentFragment();
      for (const item of totals.items) {
        frag.append(buildSummaryItemRow(item));
      }
      summaryItemsEl.replaceChildren(frag);
    }

    if (discountRowEl && discountValEl) {
      if (totals.discount > 0) {
        discountRowEl.hidden = false;
        discountValEl.textContent = `−${formatCurrency(totals.discount)}`;
      } else {
        discountRowEl.hidden = true;
      }
    }

    if (subtotalEl) subtotalEl.textContent = formatCurrency(totals.subtotal);
    if (shippingEl) shippingEl.textContent = totals.shipping === 0 ? 'Complimentary' : formatCurrency(totals.shipping);
    if (taxEl) taxEl.textContent = formatCurrency(totals.tax);
    if (totalEl) totalEl.textContent = formatCurrency(totals.total);
  }

  promoApplyBtn?.addEventListener('click', () => {
    const code = promoInput?.value.trim().toUpperCase() || '';
    activePromo = code;
    const totals = calculateCheckoutTotals(activePromo);
    if (promoFeedbackEl) {
      if (code === '') {
        promoFeedbackEl.textContent = '';
        promoFeedbackEl.hidden = true;
      } else if (totals.promoValid) {
        promoFeedbackEl.textContent = `Applied ${totals.promoCode}: ${totals.promoLabel}.`;
        promoFeedbackEl.style.color = 'var(--color-forest)';
        promoFeedbackEl.hidden = false;
      } else {
        promoFeedbackEl.textContent = 'Code not recognized. Try SPHERE15 for 15% off.';
        promoFeedbackEl.style.color = 'var(--color-danger)';
        promoFeedbackEl.hidden = false;
      }
    }
    renderSummary();
  });

  if (form) {
    bindFormValidation(form, () => {
      const formData = new FormData(form);
      const result = placeDemoOrder({
        customerName: String(formData.get('fullName') || ''),
        customerEmail: String(formData.get('email') || ''),
        shippingAddress: {
          street: String(formData.get('street') || ''),
          city: String(formData.get('city') || ''),
          postalCode: String(formData.get('postalCode') || ''),
          country: String(formData.get('country') || ''),
        },
        paymentMethod: String(formData.get('paymentMethod') || 'Demo Card •••• 4242 (Simulated)'),
        promoCode: activePromo,
      });

      if (!result.ok) {
        if (submitErrorEl) {
          submitErrorEl.textContent = result.message;
          submitErrorEl.hidden = false;
        }
        return;
      }

      setQueryParams({ order: result.order.id });
      const mainContainer = document.getElementById('checkout-main-container');
      if (mainContainer) {
        renderOrderConfirmation(mainContainer, result.order);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  window.addEventListener('shopsphere:cart-changed', renderSummary);
  renderSummary();

  const yearEl = document.getElementById('current-year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
}

initCheckoutPage();
