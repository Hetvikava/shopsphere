import { CATEGORIES } from '../data/products.js';
import {
  ORDER_STATUSES,
  createProduct,
  deleteProduct,
  getCatalogProducts,
  getDemoAdminSession,
  getOrders,
  resetAllDemoData,
  setDemoAdminSession,
  updateOrderStatus,
  updateProduct,
} from '../core/store.js';
import { createElement, debounce, formatCurrency, installDialogLightDismiss } from '../core/utils.js';
import { bindFormValidation } from '../core/validators.js';
import { showToast } from '../components/toast.js';
import { renderAnalyticsCharts } from './admin-analytics.js';

const FALLBACK_IMAGE = './assets/images/placeholder-product.svg';
const LOW_STOCK_THRESHOLD = 5;

const IMAGE_PRESETS = [
  { label: 'Headphones (Electronics)', url: './assets/images/prod-elec-headphones.webp', cutout: true },
  { label: 'Acoustic Speaker (Electronics)', url: './assets/images/prod-elec-speaker.webp', cutout: true },
  { label: 'Mechanical Keyboard (Electronics)', url: './assets/images/prod-elec-keyboard.jpg', cutout: false },
  { label: 'Induction Charger (Electronics)', url: './assets/images/prod-elec-charger.webp', cutout: true },
  { label: 'Wool Overcoat (Fashion)', url: './assets/images/prod-fash-coat.jpg', cutout: true },
  { label: 'Linen Column Dress (Fashion)', url: './assets/images/prod-fash-dress.webp', cutout: true },
  { label: 'Forest Cotton Shirt (Fashion)', url: './assets/images/prod-fash-shirt.webp', cutout: true },
  { label: 'Stoneware Pitcher (Home & Living)', url: './assets/images/prod-stoneware-pitcher.jpg', cutout: false },
  { label: 'Merino Wool Throw (Home & Living)', url: './assets/images/prod-forest-throw.jpg', cutout: false },
  { label: 'Taper Table Lamp (Home & Living)', url: './assets/images/prod-charcoal-lamp.jpg', cutout: false },
  { label: 'Dome Table Lamp (Home & Living)', url: './assets/images/cat-lighting.jpg', cutout: false },
  { label: 'Walnut Desk Set (Home & Living)', url: './assets/images/prod-walnut-tray.jpg', cutout: false },
  { label: 'Bauhaus Watch (Accessories)', url: './assets/images/prod-acc-watch.jpg', cutout: true },
  { label: 'Leather Tote (Accessories)', url: './assets/images/prod-acc-tote.webp', cutout: true },
  { label: 'Forest Sunglasses (Accessories)', url: './assets/images/prod-acc-sunglasses.webp', cutout: true },
  { label: 'Bifold Wallet (Accessories)', url: './assets/images/prod-acc-wallet.jpg', cutout: false },
];

function stockBadge(stock) {
  if (stock === 0) {
    return createElement('span', { className: 'badge badge--out', text: 'Out of Stock' });
  }
  if (stock <= LOW_STOCK_THRESHOLD) {
    return createElement('span', { className: 'badge badge--low', text: `Low (${stock})` });
  }
  return createElement('span', { className: 'badge badge--new', text: `In Stock (${stock})` });
}

function statusPillClass(status) {
  return `status-pill status-pill--${String(status || 'pending').toLowerCase()}`;
}

function initAdminDashboard() {
  const gateEl = document.getElementById('admin-gate');
  const shellEl = document.getElementById('admin-shell');
  const enterDemoBtn = document.getElementById('enter-demo-admin-btn');
  const exitDemoBtn = document.getElementById('exit-demo-admin-btn');
  const resetDemoBtn = document.getElementById('reset-demo-data-btn');
  const mobileMenuBtn = document.getElementById('admin-mobile-menu-btn');
  const mobileDialog = document.getElementById('admin-mobile-dialog');
  const mobileCloseBtn = document.getElementById('admin-mobile-close-btn');

  // Navigation & Views
  const navButtons = Array.from(document.querySelectorAll('[data-admin-view]'));
  const viewSections = Array.from(document.querySelectorAll('.admin-view'));
  let activeView = 'overview';

  // Overview KPI & Panels
  const kpiRevenueEl = document.getElementById('kpi-revenue');
  const kpiRevenueMetaEl = document.getElementById('kpi-revenue-meta');
  const kpiOrdersEl = document.getElementById('kpi-orders');
  const kpiOrdersMetaEl = document.getElementById('kpi-orders-meta');
  const kpiProductsEl = document.getElementById('kpi-products');
  const kpiProductsMetaEl = document.getElementById('kpi-products-meta');
  const kpiLowStockEl = document.getElementById('kpi-low-stock');
  const kpiLowStockCardEl = document.getElementById('kpi-low-stock-card');
  const kpiLowStockMetaEl = document.getElementById('kpi-low-stock-meta');
  const navProductsCountEl = document.getElementById('nav-products-count');
  const navLowStockCountEl = document.getElementById('nav-low-stock-count');
  const navOrdersCountEl = document.getElementById('nav-orders-count');
  const overviewLowStockList = document.getElementById('overview-low-stock-list');
  const overviewRecentOrdersList = document.getElementById('overview-recent-orders-list');

  // Products CRUD View
  const prodSearchInput = document.getElementById('admin-prod-search');
  const prodCatSelect = document.getElementById('admin-prod-category');
  const prodTableBody = document.getElementById('admin-products-tbody');
  const addProductBtn = document.getElementById('add-product-btn');

  // Product Add/Edit Modal
  const productModal = document.getElementById('product-form-dialog');
  const productModalTitle = document.getElementById('product-modal-title');
  const productForm = document.getElementById('product-crud-form');
  const productIdInput = document.getElementById('pf-id');
  const pfName = document.getElementById('pf-name');
  const pfSku = document.getElementById('pf-sku');
  const pfCategory = document.getElementById('pf-category');
  const pfPrice = document.getElementById('pf-price');
  const pfComparePrice = document.getElementById('pf-compare-price');
  const pfStock = document.getElementById('pf-stock');
  const pfPreset = document.getElementById('pf-image-preset');
  const pfImage = document.getElementById('pf-image');
  const pfPreview = document.getElementById('pf-image-preview');
  const pfCutout = document.getElementById('pf-cutout');
  const pfFeatured = document.getElementById('pf-featured');
  const pfMaterial = document.getElementById('pf-material');
  const pfDimensions = document.getElementById('pf-dimensions');
  const pfDescription = document.getElementById('pf-description');
  const pfCloseBtn = document.getElementById('pf-close-btn');
  const pfCancelBtn = document.getElementById('pf-cancel-btn');

  // Delete Confirm Modal
  const deleteModal = document.getElementById('delete-confirm-dialog');
  const deleteTargetNameEl = document.getElementById('delete-target-name');
  const deleteConfirmBtn = document.getElementById('delete-confirm-btn');
  const deleteCancelBtn = document.getElementById('delete-cancel-btn');
  let pendingDeleteId = null;

  // Reset Demo Data Confirm Modal
  const resetModal = document.getElementById('reset-confirm-dialog');
  const resetConfirmBtn = document.getElementById('reset-confirm-btn');
  const resetCancelBtn = document.getElementById('reset-cancel-btn');

  // Inventory View
  const invFilterPills = Array.from(document.querySelectorAll('.filter-pill[data-inv-filter]'));
  const invTableBody = document.getElementById('admin-inventory-tbody');
  let activeInvFilter = 'all';

  // Orders View
  const orderSearchInput = document.getElementById('admin-order-search');
  const orderStatusSelect = document.getElementById('admin-order-status');
  const ordersTableBody = document.getElementById('admin-orders-tbody');
  const orderDetailModal = document.getElementById('order-detail-dialog');
  const orderDetailBody = document.getElementById('order-detail-body');
  const orderDetailCloseBtn = document.getElementById('order-detail-close-btn');

  for (const dlg of document.querySelectorAll('dialog[closedby="any"]')) {
    installDialogLightDismiss(dlg);
  }

  // Populate category & preset selects
  if (prodCatSelect) {
    for (const cat of CATEGORIES) {
      prodCatSelect.append(createElement('option', { text: cat.name, attrs: { value: cat.name } }));
    }
  }
  if (pfCategory) {
    for (const cat of CATEGORIES) {
      pfCategory.append(createElement('option', { text: cat.name, attrs: { value: cat.name } }));
    }
  }
  if (pfPreset) {
    for (const preset of IMAGE_PRESETS) {
      pfPreset.append(
        createElement('option', {
          text: preset.label,
          attrs: { value: preset.url },
          dataset: { cutout: String(preset.cutout) },
        })
      );
    }
  }

  // Demo Session Gate
  function syncAuthGate() {
    const session = getDemoAdminSession();
    if (gateEl && shellEl) {
      gateEl.hidden = session.active;
      shellEl.hidden = !session.active;
    }
    if (session.active) {
      renderAll();
    }
  }

  enterDemoBtn?.addEventListener('click', () => {
    setDemoAdminSession(true);
    syncAuthGate();
  });

  exitDemoBtn?.addEventListener('click', () => {
    setDemoAdminSession(false);
    syncAuthGate();
  });

  // View Switching
  function switchView(nextView) {
    activeView = nextView;
    for (const btn of navButtons) {
      const isMatch = btn.dataset.adminView === nextView;
      btn.setAttribute('aria-current', isMatch ? 'page' : 'false');
    }
    for (const sec of viewSections) {
      sec.hidden = sec.id !== `view-${nextView}`;
    }
    if (mobileDialog?.open) mobileDialog.close();
    if (nextView === 'overview') {
      renderAnalyticsCharts(getOrders());
    }
  }

  for (const btn of navButtons) {
    btn.addEventListener('click', () => {
      switchView(btn.dataset.adminView || 'overview');
    });
  }

  document.getElementById('jump-to-low-stock')?.addEventListener('click', () => {
    activeInvFilter = 'low';
    for (const p of invFilterPills) {
      p.setAttribute('aria-pressed', String(p.dataset.invFilter === 'low'));
    }
    switchView('inventory');
    renderInventoryTable();
  });

  document.getElementById('jump-to-orders')?.addEventListener('click', () => switchView('orders'));

  mobileMenuBtn?.addEventListener('click', () => mobileDialog?.showModal());
  mobileCloseBtn?.addEventListener('click', () => mobileDialog?.close());

  // =========================================================================
  // RENDER OVERVIEW (KPIs + CHARTS + ALERTS + RECENT ORDERS)
  // =========================================================================
  function renderOverview(products, orders) {
    const activeOrders = orders.filter((o) => o.status !== 'Cancelled');
    const liveOrders = activeOrders.filter((o) => o.origin === 'demo-checkout');
    const historicalOrders = activeOrders.filter((o) => o.origin !== 'demo-checkout');

    const historicalRev = historicalOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const liveRev = liveOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const totalRev = historicalRev + liveRev;

    const lowStockItems = products.filter((p) => p.stock <= LOW_STOCK_THRESHOLD);
    const outOfStockCount = products.filter((p) => p.stock === 0).length;
    const pendingCount = orders.filter((o) => o.status === 'Pending').length;

    if (kpiRevenueEl) kpiRevenueEl.textContent = formatCurrency(totalRev);
    if (kpiRevenueMetaEl) {
      kpiRevenueMetaEl.textContent = `${formatCurrency(historicalRev)} historical • ${formatCurrency(liveRev)} live demo`;
    }

    if (kpiOrdersEl) kpiOrdersEl.textContent = String(orders.length);
    if (kpiOrdersMetaEl) {
      kpiOrdersMetaEl.textContent = `${historicalOrders.length} historical • ${liveOrders.length} live demo`;
    }

    if (kpiProductsEl) kpiProductsEl.textContent = String(products.length);
    if (kpiProductsMetaEl) {
      kpiProductsMetaEl.textContent = `Across ${CATEGORIES.length} active categories`;
    }

    if (kpiLowStockEl) kpiLowStockEl.textContent = String(lowStockItems.length);
    if (kpiLowStockCardEl) {
      kpiLowStockCardEl.classList.toggle('kpi-card--alert', lowStockItems.length > 0);
    }
    if (kpiLowStockMetaEl) {
      kpiLowStockMetaEl.textContent =
        lowStockItems.length === 0
          ? 'All products healthy (> 5 units)'
          : `${outOfStockCount} out of stock • ${lowStockItems.length - outOfStockCount} low (≤ ${LOW_STOCK_THRESHOLD})`;
    }

    if (navProductsCountEl) navProductsCountEl.textContent = String(products.length);
    if (navLowStockCountEl) {
      navLowStockCountEl.textContent = String(lowStockItems.length);
      navLowStockCountEl.classList.toggle('admin-nav__badge--alert', lowStockItems.length > 0);
    }
    if (navOrdersCountEl) navOrdersCountEl.textContent = String(pendingCount || orders.length);

    if (overviewLowStockList) {
      if (lowStockItems.length === 0) {
        overviewLowStockList.replaceChildren(
          createElement('p', { className: 'admin-panel__note', text: 'No low-stock alerts right now.' })
        );
      } else {
        const frag = document.createDocumentFragment();
        for (const prod of lowStockItems.slice(0, 5)) {
          frag.append(
            createElement('li', { className: 'mini-row' }, [
              createElement('div', {}, [
                createElement('p', { className: 'mini-row__title', text: prod.name }),
                createElement('p', { className: 'mini-row__meta', text: `${prod.sku} • ${prod.category}` }),
              ]),
              stockBadge(prod.stock),
            ])
          );
        }
        overviewLowStockList.replaceChildren(frag);
      }
    }

    if (overviewRecentOrdersList) {
      const frag = document.createDocumentFragment();
      for (const order of orders.slice(0, 5)) {
        const originTag =
          order.origin === 'demo-checkout'
            ? createElement('span', { className: 'origin-badge origin-badge--live', text: 'Live Demo' })
            : createElement('span', { className: 'origin-badge origin-badge--historical', text: 'Historical' });

        const items = Array.isArray(order.items) ? order.items : [];
        frag.append(
          createElement('li', { className: 'mini-row' }, [
            createElement('div', {}, [
              createElement('p', { className: 'mini-row__title', text: `${order.id} — ${order.customerName}` }),
              createElement('p', {
                className: 'mini-row__meta',
                text: `${formatCurrency(order.total)} • ${items.length} ${items.length === 1 ? 'item' : 'items'}`,
              }),
            ]),
            createElement('div', { className: 'table-actions' }, [
              originTag,
              createElement('span', { className: statusPillClass(order.status), text: order.status }),
            ]),
          ])
        );
      }
      overviewRecentOrdersList.replaceChildren(frag);
    }

    if (activeView === 'overview') {
      renderAnalyticsCharts(orders);
    }
  }

  // =========================================================================
  // PRODUCTS MANAGEMENT TABLE (CRUD)
  // =========================================================================
  function renderProductsTable() {
    if (!prodTableBody) return;
    const { products } = getCatalogProducts();
    const q = (prodSearchInput?.value || '').trim().toLowerCase();
    const catFilter = prodCatSelect?.value || 'All';

    const filtered = products.filter((p) => {
      if (catFilter !== 'All' && p.category !== catFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      prodTableBody.replaceChildren(
        createElement('tr', {}, [
          createElement('td', {
            attrs: { colspan: '6' },
            text: 'No products match your search or category filter.',
          }),
        ])
      );
      return;
    }

    const frag = document.createDocumentFragment();
    for (const prod of filtered) {
      const thumb = createElement('img', {
        className: prod.studioCutout
          ? 'table-product__thumb table-product__thumb--cutout'
          : 'table-product__thumb',
        attrs: { src: prod.image, alt: '', width: '44', height: '54' },
      });
      thumb.addEventListener('error', () => {
        if (thumb.getAttribute('src') !== FALLBACK_IMAGE) thumb.setAttribute('src', FALLBACK_IMAGE);
      });

      const editBtn = createElement('button', {
        className: 'btn btn--secondary btn--sm',
        text: 'Edit',
        attrs: { type: 'button', 'aria-label': `Edit ${prod.name}` },
      });
      editBtn.addEventListener('click', () => openProductModal(prod));

      const delBtn = createElement('button', {
        className: 'btn btn--secondary btn--sm',
        text: 'Delete',
        attrs: { type: 'button', 'aria-label': `Delete ${prod.name}` },
      });
      delBtn.style.borderColor = 'var(--color-danger)';
      delBtn.style.color = 'var(--color-danger)';
      delBtn.addEventListener('click', () => openDeleteConfirm(prod));

      frag.append(
        createElement('tr', { dataset: { productId: prod.id } }, [
          createElement('th', { attrs: { scope: 'row' } }, [
            createElement('div', { className: 'table-product' }, [
              thumb,
              createElement('div', {}, [
                createElement('p', { className: 'table-product__name', text: prod.name }),
                createElement('p', { className: 'table-product__sku', text: prod.sku }),
              ]),
            ]),
          ]),
          createElement('td', { attrs: { 'data-label': 'Category' }, text: prod.category }),
          createElement('td', { attrs: { 'data-label': 'Price' }, text: formatCurrency(prod.price) }),
          createElement('td', { attrs: { 'data-label': 'Stock' } }, [stockBadge(prod.stock)]),
          createElement('td', {
            attrs: { 'data-label': 'Featured' },
            text: prod.featured ? 'Featured' : 'Standard',
          }),
          createElement('td', { attrs: { 'data-label': 'Actions' } }, [
            createElement('div', { className: 'table-actions' }, [editBtn, delBtn]),
          ]),
        ])
      );
    }

    prodTableBody.replaceChildren(frag);
  }

  function updateImagePreview() {
    if (!pfPreview || !pfImage) return;
    const url = pfImage.value.trim() || FALLBACK_IMAGE;
    pfPreview.setAttribute('src', url);
  }

  pfPreview?.addEventListener('error', () => {
    if (pfPreview.getAttribute('src') !== FALLBACK_IMAGE) {
      pfPreview.setAttribute('src', FALLBACK_IMAGE);
    }
  });

  pfImage?.addEventListener('input', updateImagePreview);

  pfPreset?.addEventListener('change', () => {
    const selectedOpt = pfPreset.selectedOptions[0];
    if (!selectedOpt || !selectedOpt.value) return;
    if (pfImage) pfImage.value = selectedOpt.value;
    if (pfCutout) pfCutout.checked = selectedOpt.dataset.cutout === 'true';
    updateImagePreview();
  });

  function clearFormErrors(form) {
    for (const el of form.querySelectorAll('.is-invalid')) {
      el.classList.remove('is-invalid');
      el.setAttribute('aria-invalid', 'false');
    }
    for (const err of form.querySelectorAll('.form-error')) {
      err.textContent = '';
      err.hidden = true;
    }
  }

  function openProductModal(product = null) {
    if (!productForm || !productModal) return;
    productForm.reset();
    clearFormErrors(productForm);

    if (product) {
      if (productModalTitle) productModalTitle.textContent = `Edit ${product.name}`;
      if (productIdInput) productIdInput.value = product.id;
      if (pfName) pfName.value = product.name;
      if (pfSku) pfSku.value = product.sku;
      if (pfCategory) pfCategory.value = product.category;
      if (pfPrice) pfPrice.value = String(product.price);
      if (pfComparePrice) pfComparePrice.value = product.compareAtPrice ? String(product.compareAtPrice) : '';
      if (pfStock) pfStock.value = String(product.stock);
      if (pfImage) pfImage.value = product.image;
      if (pfCutout) pfCutout.checked = Boolean(product.studioCutout);
      if (pfFeatured) pfFeatured.checked = Boolean(product.featured);
      if (pfMaterial) pfMaterial.value = product.material || '';
      if (pfDimensions) pfDimensions.value = product.dimensions || '';
      if (pfDescription) pfDescription.value = product.description || '';
    } else {
      if (productModalTitle) productModalTitle.textContent = 'Add New Product';
      if (productIdInput) productIdInput.value = '';
      if (pfImage) pfImage.value = './assets/images/prod-stoneware-pitcher.jpg';
      if (pfStock) pfStock.value = '10';
    }

    updateImagePreview();
    productModal.showModal();
  }

  addProductBtn?.addEventListener('click', () => openProductModal(null));
  pfCloseBtn?.addEventListener('click', () => productModal?.close());
  pfCancelBtn?.addEventListener('click', () => productModal?.close());

  if (productForm) {
    bindFormValidation(productForm, () => {
      const payload = {
        name: pfName?.value || '',
        sku: pfSku?.value || '',
        category: pfCategory?.value || 'Home & Living',
        price: pfPrice?.value || 0,
        compareAtPrice: pfComparePrice?.value || null,
        stock: pfStock?.value || 0,
        image: pfImage?.value || FALLBACK_IMAGE,
        studioCutout: Boolean(pfCutout?.checked),
        featured: Boolean(pfFeatured?.checked),
        material: pfMaterial?.value || '',
        dimensions: pfDimensions?.value || '',
        description: pfDescription?.value || '',
      };

      const editId = productIdInput?.value.trim();
      if (editId) {
        updateProduct(editId, payload);
        showToast(`Updated ${payload.name}.`);
      } else {
        createProduct(payload);
        showToast(`Created ${payload.name}.`);
      }

      productModal?.close();
      renderAll();
    });
  }

  // Delete Confirmation
  function openDeleteConfirm(product) {
    pendingDeleteId = product.id;
    if (deleteTargetNameEl) deleteTargetNameEl.textContent = product.name;
    deleteModal?.showModal();
  }

  deleteCancelBtn?.addEventListener('click', () => {
    pendingDeleteId = null;
    deleteModal?.close();
  });

  deleteConfirmBtn?.addEventListener('click', () => {
    if (!pendingDeleteId) return;
    const res = deleteProduct(pendingDeleteId);
    pendingDeleteId = null;
    deleteModal?.close();
    if (res.ok) {
      showToast('Product deleted from catalog.', { variant: 'info' });
      renderAll();
    }
  });

  // =========================================================================
  // INVENTORY MANAGEMENT VIEW
  // =========================================================================
  function renderInventoryTable() {
    if (!invTableBody) return;
    const { products } = getCatalogProducts();

    const filtered = products.filter((p) => {
      if (activeInvFilter === 'low') return p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD;
      if (activeInvFilter === 'out') return p.stock === 0;
      return true;
    });

    if (filtered.length === 0) {
      invTableBody.replaceChildren(
        createElement('tr', {}, [
          createElement('td', {
            attrs: { colspan: '5' },
            text: 'No items match this stock filter.',
          }),
        ])
      );
      return;
    }

    const frag = document.createDocumentFragment();
    for (const prod of filtered) {
      const stockInput = createElement('input', {
        className: 'inline-stock-input',
        attrs: {
          type: 'number',
          min: '0',
          step: '1',
          value: String(prod.stock),
          'aria-label': `Stock quantity for ${prod.name}`,
        },
      });

      const decBtn = createElement('button', {
        className: 'btn btn--secondary btn--sm',
        text: '−1',
        attrs: { type: 'button', disabled: prod.stock <= 0, 'aria-label': `Decrease stock of ${prod.name}` },
      });
      decBtn.addEventListener('click', () => {
        updateProduct(prod.id, { stock: Math.max(0, prod.stock - 1) });
        renderAll();
      });

      const incFiveBtn = createElement('button', {
        className: 'btn btn--secondary btn--sm',
        text: '+5',
        attrs: { type: 'button', 'aria-label': `Restock ${prod.name} by 5` },
      });
      incFiveBtn.addEventListener('click', () => {
        updateProduct(prod.id, { stock: prod.stock + 5 });
        showToast(`Restocked ${prod.name} (+5).`);
        renderAll();
      });

      const saveBtn = createElement('button', {
        className: 'btn btn--primary btn--sm',
        text: 'Save',
        attrs: { type: 'button' },
      });
      saveBtn.addEventListener('click', () => {
        const val = Number(stockInput.value);
        if (!Number.isInteger(val) || val < 0) {
          stockInput.value = String(prod.stock);
          showToast('Stock must be a whole number of 0 or greater.', { variant: 'warning' });
          return;
        }
        updateProduct(prod.id, { stock: val });
        showToast(`Saved stock for ${prod.name}: ${val}.`);
        renderAll();
      });

      frag.append(
        createElement('tr', {}, [
          createElement('th', { attrs: { scope: 'row' } }, [
            createElement('p', { className: 'table-product__name', text: prod.name }),
            createElement('p', { className: 'table-product__sku', text: prod.sku }),
          ]),
          createElement('td', { attrs: { 'data-label': 'Category' }, text: prod.category }),
          createElement('td', { attrs: { 'data-label': 'Price' }, text: formatCurrency(prod.price) }),
          createElement('td', { attrs: { 'data-label': 'Status' } }, [stockBadge(prod.stock)]),
          createElement('td', { attrs: { 'data-label': 'Adjust Stock' } }, [
            createElement('div', { className: 'inline-stock-controls' }, [
              decBtn,
              stockInput,
              saveBtn,
              incFiveBtn,
            ]),
          ]),
        ])
      );
    }

    invTableBody.replaceChildren(frag);
  }

  for (const pill of invFilterPills) {
    pill.addEventListener('click', () => {
      activeInvFilter = pill.dataset.invFilter || 'all';
      for (const p of invFilterPills) {
        p.setAttribute('aria-pressed', String(p === pill));
      }
      renderInventoryTable();
    });
  }

  // =========================================================================
  // ORDERS MANAGEMENT TABLE & STATUS UPDATES
  // =========================================================================
  function openOrderDetail(order) {
    if (!orderDetailModal || !orderDetailBody) return;
    const addr = order.shippingAddress;
    const itemRows = (order.items || []).map((item) =>
      createElement('li', { className: 'mini-row' }, [
        createElement('span', { className: 'mini-row__title', text: `${item.name} × ${item.quantity}` }),
        createElement('span', {
          className: 'mini-row__meta',
          text: formatCurrency(item.unitPrice * item.quantity),
        }),
      ])
    );

    orderDetailBody.replaceChildren(
      createElement('div', { className: 'confirmation-meta' }, [
        createElement('div', {}, [
          createElement('p', { className: 'confirmation-meta__label', text: 'Order ID' }),
          createElement('p', { className: 'confirmation-meta__value', text: order.id }),
        ]),
        createElement('div', {}, [
          createElement('p', { className: 'confirmation-meta__label', text: 'Customer' }),
          createElement('p', { className: 'confirmation-meta__value', text: `${order.customerName} (${order.customerEmail})` }),
        ]),
        createElement('div', {}, [
          createElement('p', { className: 'confirmation-meta__label', text: 'Data Origin' }),
          createElement('p', {
            className: 'confirmation-meta__value',
            text: order.origin === 'demo-checkout' ? 'Live Demo Checkout' : 'Sample Historical Baseline',
          }),
        ]),
        createElement('div', {}, [
          createElement('p', { className: 'confirmation-meta__label', text: 'Order Total' }),
          createElement('p', { className: 'confirmation-meta__value', text: formatCurrency(order.total) }),
        ]),
      ]),
      createElement('div', {}, [
        createElement('h3', { className: 'filter-group__label', text: 'Line Items' }),
        createElement('ul', { className: 'mini-list', attrs: { style: 'margin-block-start: 0.5rem;' } }, itemRows),
      ]),
      addr
        ? createElement('p', {
            className: 'admin-panel__note',
            text: `Shipping to: ${addr.street}, ${addr.city} ${addr.postalCode}, ${addr.country}`,
          })
        : null
    );

    orderDetailModal.showModal();
  }

  orderDetailCloseBtn?.addEventListener('click', () => orderDetailModal?.close());

  function renderOrdersTable() {
    if (!ordersTableBody) return;
    const orders = getOrders();
    const q = (orderSearchInput?.value || '').trim().toLowerCase();
    const statusFilter = orderStatusSelect?.value || 'All';

    const filtered = orders.filter((order) => {
      if (statusFilter !== 'All' && order.status !== statusFilter) return false;
      if (q) {
        const hay = `${order.id} ${order.customerName} ${order.customerEmail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      ordersTableBody.replaceChildren(
        createElement('tr', {}, [
          createElement('td', { attrs: { colspan: '6' }, text: 'No matching orders found.' }),
        ])
      );
      return;
    }

    const frag = document.createDocumentFragment();
    for (const order of filtered) {
      const select = createElement('select', {
        className: 'status-select',
        attrs: { 'aria-label': `Order status for ${order.id}` },
      });
      for (const st of ORDER_STATUSES) {
        select.append(
          createElement('option', {
            text: st,
            attrs: { value: st, selected: st === order.status },
          })
        );
      }

      select.addEventListener('change', () => {
        updateOrderStatus(order.id, select.value);
        showToast(`Order ${order.id} marked ${select.value}.`);
        renderAll();
      });

      const inspectBtn = createElement('button', {
        className: 'btn btn--secondary btn--sm',
        text: 'Inspect',
        attrs: { type: 'button' },
      });
      inspectBtn.addEventListener('click', () => openOrderDetail(order));

      const originBadge =
        order.origin === 'demo-checkout'
          ? createElement('span', { className: 'origin-badge origin-badge--live', text: 'Live Demo' })
          : createElement('span', { className: 'origin-badge origin-badge--historical', text: 'Historical' });

      frag.append(
        createElement('tr', { dataset: { orderId: order.id } }, [
          createElement('th', { attrs: { scope: 'row' } }, [
            createElement('p', { className: 'table-product__name', text: order.id }),
            createElement('p', {
              className: 'table-product__sku',
              text: new Date(order.createdAt).toLocaleDateString('en-US', { dateStyle: 'medium' }),
            }),
          ]),
          createElement('td', { attrs: { 'data-label': 'Customer' } }, [
            createElement('p', { className: 'table-product__name', text: order.customerName }),
            createElement('p', { className: 'table-product__sku', text: order.customerEmail }),
          ]),
          createElement('td', { attrs: { 'data-label': 'Source' } }, [originBadge]),
          createElement('td', { attrs: { 'data-label': 'Total' }, text: formatCurrency(order.total) }),
          createElement('td', { attrs: { 'data-label': 'Status' } }, [select]),
          createElement('td', { attrs: { 'data-label': 'Details' } }, [inspectBtn]),
        ])
      );
    }

    ordersTableBody.replaceChildren(frag);
  }

  // Filter Event Listeners
  const debouncedProdRender = debounce(renderProductsTable, 150);
  prodSearchInput?.addEventListener('input', debouncedProdRender);
  prodCatSelect?.addEventListener('change', renderProductsTable);

  const debouncedOrderRender = debounce(renderOrdersTable, 150);
  orderSearchInput?.addEventListener('input', debouncedOrderRender);
  orderStatusSelect?.addEventListener('change', renderOrdersTable);

  // Reset Demo Data
  resetDemoBtn?.addEventListener('click', () => resetModal?.showModal());
  resetCancelBtn?.addEventListener('click', () => resetModal?.close());
  resetConfirmBtn?.addEventListener('click', () => {
    resetAllDemoData();
    resetModal?.close();
    showToast('All demo catalog, order, and bag data restored.', { variant: 'info' });
    renderAll();
  });

  function renderAll() {
    const { products } = getCatalogProducts();
    const orders = getOrders();
    renderOverview(products, orders);
    renderProductsTable();
    renderInventoryTable();
    renderOrdersTable();
  }

  // Sync with storefront tabs
  window.addEventListener('shopsphere:products-changed', renderAll);
  window.addEventListener('shopsphere:orders-changed', renderAll);
  window.addEventListener('storage', (e) => {
    if (e.key === 'shopsphere_v1_products' || e.key === 'shopsphere_v1_orders') {
      renderAll();
    }
  });

  syncAuthGate();
}

initAdminDashboard();
