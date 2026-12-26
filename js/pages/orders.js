import { getOrders } from '../core/store.js';
import { createElement, debounce, formatCurrency } from '../core/utils.js';
import { initNavbar } from '../components/navbar.js';
import { initCartDrawer } from '../components/cart-drawer.js';
import { initWishlistDrawer } from '../components/wishlist-drawer.js';

const FALLBACK_IMAGE = './assets/images/placeholder-product.svg';

function statusClass(status) {
  return `status-pill status-pill--${String(status || 'pending').toLowerCase()}`;
}

function renderOrderCard(order) {
  const placedAt = new Date(order.createdAt).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const itemList = createElement('ul', { className: 'summary-items' });
  for (const item of order.items) {
    const img = createElement('img', {
      className: item.studioCutout ? 'summary-item__img summary-item__img--cutout' : 'summary-item__img',
      attrs: { src: item.image, alt: item.name, width: '72', height: '90' },
    });
    img.addEventListener('error', () => {
      if (img.getAttribute('src') !== FALLBACK_IMAGE) img.setAttribute('src', FALLBACK_IMAGE);
    });

    itemList.append(
      createElement('li', { className: 'summary-item' }, [
        createElement('div', { className: 'summary-item__media' }, [img]),
        createElement('div', {}, [
          createElement('p', { className: 'summary-item__name', text: item.name }),
          createElement('p', {
            className: 'summary-item__qty',
            text: `Qty ${item.quantity} × ${formatCurrency(item.unitPrice)}`,
          }),
        ]),
        createElement('span', {
          className: 'summary-item__total',
          text: formatCurrency(item.unitPrice * item.quantity),
        }),
      ])
    );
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
        createElement('dt', { text: `Discount (${order.promoCode || 'Promo'})` }),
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
      createElement('dt', { text: 'Tax' }),
      createElement('dd', { text: formatCurrency(order.tax) }),
    ]),
    createElement('div', { className: 'drawer-summary__row drawer-summary__row--total' }, [
      createElement('dt', { text: 'Total' }),
      createElement('dd', { text: formatCurrency(order.total) }),
    ])
  );

  const addr = order.shippingAddress;
  const addrText = addr
    ? `${order.customerName} • ${addr.street}, ${addr.city} ${addr.postalCode}, ${addr.country}`
    : order.customerName;

  return createElement('article', { className: 'order-card', dataset: { orderId: order.id } }, [
    createElement('header', { className: 'order-card__header' }, [
      createElement('div', {}, [
        createElement('h2', { className: 'order-card__id', text: order.id }),
        createElement('p', { className: 'order-card__date', text: `Placed ${placedAt} • ${order.paymentMethod}` }),
      ]),
      createElement('span', { className: statusClass(order.status), text: order.status }),
    ]),
    createElement('div', { className: 'order-card__body' }, [
      itemList,
      createElement('div', { className: 'order-card__summary' }, [
        createElement('dl', { className: 'drawer-summary' }, summaryRows),
        createElement('p', { className: 'order-card__address', text: addrText }),
      ]),
    ]),
  ]);
}

function initOrdersPage() {
  initNavbar();
  initCartDrawer();
  initWishlistDrawer();

  const listEl = document.getElementById('orders-list');
  const searchInput = document.getElementById('orders-search');
  const searchClearBtn = document.getElementById('orders-search-clear');
  const statusButtons = Array.from(document.querySelectorAll('.filter-pill[data-status]'));
  const countEl = document.getElementById('orders-count');

  let activeStatus = 'All';
  let query = '';

  function render() {
    if (!listEl) return;
    const allOrders = getOrders();
    const q = query.trim().toLowerCase();

    const filtered = allOrders.filter((order) => {
      if (activeStatus !== 'All' && order.status !== activeStatus) return false;
      if (q) {
        const hay = [
          order.id,
          order.customerName,
          order.customerEmail,
          ...order.items.map((i) => i.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (countEl) {
      countEl.textContent = `Showing ${filtered.length} of ${allOrders.length} orders`;
    }

    if (filtered.length === 0) {
      const resetBtn = createElement('button', {
        className: 'btn btn--primary btn--sm',
        text: 'Show All Orders',
        attrs: { type: 'button' },
      });
      resetBtn.addEventListener('click', () => {
        activeStatus = 'All';
        query = '';
        if (searchInput) searchInput.value = '';
        for (const btn of statusButtons) {
          btn.setAttribute('aria-pressed', String(btn.dataset.status === 'All'));
        }
        render();
      });

      listEl.replaceChildren(
        createElement('div', { className: 'state-card', attrs: { role: 'status' } }, [
          createElement('div', { className: 'state-card__icon', attrs: { 'aria-hidden': 'true' }, text: '◻' }),
          createElement('h2', { className: 'state-card__title', text: 'No matching orders found' }),
          createElement('p', {
            className: 'state-card__copy',
            text: 'No orders match the selected status or search term.',
          }),
          resetBtn,
        ])
      );
      return;
    }

    const frag = document.createDocumentFragment();
    for (const order of filtered) {
      frag.append(renderOrderCard(order));
    }
    listEl.replaceChildren(frag);
  }

  for (const btn of statusButtons) {
    btn.addEventListener('click', () => {
      activeStatus = btn.dataset.status || 'All';
      for (const b of statusButtons) {
        b.setAttribute('aria-pressed', String(b === btn));
      }
      render();
    });
  }

  const debouncedRender = debounce(render, 150);
  searchInput?.addEventListener('input', () => {
    query = searchInput.value;
    if (searchClearBtn) searchClearBtn.hidden = query.trim() === '';
    debouncedRender();
  });

  searchClearBtn?.addEventListener('click', () => {
    query = '';
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    if (searchClearBtn) searchClearBtn.hidden = true;
    render();
  });

  window.addEventListener('shopsphere:orders-changed', render);
  window.addEventListener('storage', (e) => {
    if (e.key === 'shopsphere_v1_orders') render();
  });

  render();

  const yearEl = document.getElementById('current-year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
}

initOrdersPage();
