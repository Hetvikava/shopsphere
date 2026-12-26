import { CATEGORIES } from '../data/products.js';
import { getCatalogProducts, resetCatalogProducts } from '../core/store.js';
import {
  createElement,
  debounce,
  formatCurrency,
  getQueryParam,
  setQueryParams,
} from '../core/utils.js';
import { initNavbar } from '../components/navbar.js';
import { initCartDrawer } from '../components/cart-drawer.js';
import { initWishlistDrawer } from '../components/wishlist-drawer.js';
import { renderProductCard } from '../components/product-card.js';
import { createQuickViewController } from '../components/quick-view.js';

const SORT_MODES = {
  featured: (a, b) => Number(b.featured) - Number(a.featured) || b.rating - a.rating,
  'price-asc': (a, b) => a.price - b.price || b.rating - a.rating,
  'price-desc': (a, b) => b.price - a.price || b.rating - a.rating,
  'rating-desc': (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
  newest: (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
};

function renderSkeletons(grid, count = 6) {
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    fragment.append(
      createElement('div', { className: 'skeleton-card', attrs: { 'aria-hidden': 'true' } }, [
        createElement('div', { className: 'skeleton-block skeleton-card__media' }),
        createElement('div', { className: 'skeleton-card__body' }, [
          createElement('div', { className: 'skeleton-block skeleton-line skeleton-line--short' }),
          createElement('div', { className: 'skeleton-block skeleton-line skeleton-line--title' }),
          createElement('div', { className: 'skeleton-block skeleton-line' }),
        ]),
      ])
    );
  }
  grid.replaceChildren(fragment);
}

function renderEmptyState(grid, onClear) {
  const resetBtn = createElement('button', {
    className: 'btn btn--primary btn--sm',
    text: 'Clear All Filters',
    attrs: { type: 'button' },
  });
  resetBtn.addEventListener('click', onClear);

  grid.replaceChildren(
    createElement('div', { className: 'state-card', attrs: { role: 'status' } }, [
      createElement('div', { className: 'state-card__icon', attrs: { 'aria-hidden': 'true' }, text: '∅' }),
      createElement('h2', { className: 'state-card__title', text: 'No matching products found' }),
      createElement('p', {
        className: 'state-card__copy',
        text: 'Try broadening your search terms, adjusting the price range, or resetting active category filters.',
      }),
      resetBtn,
    ])
  );
}

function renderErrorState(grid, message, onRetry) {
  const retryBtn = createElement('button', {
    className: 'btn btn--primary btn--sm',
    text: 'Restore Catalog Data',
    attrs: { type: 'button' },
  });
  retryBtn.addEventListener('click', onRetry);

  grid.replaceChildren(
    createElement('div', { className: 'state-card state-card--error', attrs: { role: 'alert' } }, [
      createElement('div', { className: 'state-card__icon', attrs: { 'aria-hidden': 'true' }, text: '!' }),
      createElement('h2', { className: 'state-card__title', text: 'Unable to load product catalog' }),
      createElement('p', { className: 'state-card__copy', text: message }),
      retryBtn,
    ])
  );
}

function initCatalogPage() {
  initNavbar();
  initCartDrawer();
  initWishlistDrawer();
  const openQuickView = createQuickViewController();

  const form = document.getElementById('catalog-filter-form');
  const searchInput = document.getElementById('catalog-search');
  const searchClearBtn = document.getElementById('search-clear-btn');
  const categoryListEl = document.getElementById('category-checklist');
  const minPriceInput = document.getElementById('price-min');
  const maxPriceInput = document.getElementById('price-max');
  const priceErrorEl = document.getElementById('price-error');
  const sortSelect = document.getElementById('catalog-sort');
  const clearFiltersBtn = document.getElementById('clear-filters-btn');
  const mobileToggleBtn = document.getElementById('mobile-filter-toggle');
  const filterPanel = document.getElementById('filter-panel');
  const resultsCountEl = document.getElementById('results-count');
  const activeChipsEl = document.getElementById('active-chips');
  const gridEl = document.getElementById('catalog-grid');
  const liveAnnouncerEl = document.getElementById('catalog-live-status');

  if (!gridEl) return;

  // Responsive mobile filter disclosure
  const mobileQuery = window.matchMedia('(max-width: 58rem)');
  function syncFilterPanelVisibility() {
    if (!filterPanel || !mobileToggleBtn) return;
    if (mobileQuery.matches) {
      const expanded = mobileToggleBtn.getAttribute('aria-expanded') === 'true';
      filterPanel.hidden = !expanded;
    } else {
      filterPanel.hidden = false;
    }
  }
  mobileToggleBtn?.addEventListener('click', () => {
    const next = mobileToggleBtn.getAttribute('aria-expanded') !== 'true';
    mobileToggleBtn.setAttribute('aria-expanded', String(next));
    syncFilterPanelVisibility();
  });
  mobileQuery.addEventListener('change', syncFilterPanelVisibility);
  syncFilterPanelVisibility();

  // State
  let allProducts = [];
  let hasCatalogError = false;

  const initialCatParam = getQueryParam('category');
  const initialCategories = initialCatParam
    ? initialCatParam
        .split(',')
        .map((c) => c.trim())
        .filter((name) => CATEGORIES.some((cat) => cat.name === name))
    : [];

  const state = {
    query: getQueryParam('q') || '',
    categories: new Set(initialCategories),
    minPrice: getQueryParam('min') || '',
    maxPrice: getQueryParam('max') || '',
    sort: SORT_MODES[getQueryParam('sort')] ? getQueryParam('sort') : 'featured',
  };

  // Hydrate initial control values from URL
  if (searchInput) searchInput.value = state.query;
  if (minPriceInput) minPriceInput.value = state.minPrice;
  if (maxPriceInput) maxPriceInput.value = state.maxPrice;
  if (sortSelect) sortSelect.value = state.sort;

  function renderCategoryCheckboxes() {
    if (!categoryListEl) return;
    const fragment = document.createDocumentFragment();

    for (const cat of CATEGORIES) {
      const count = allProducts.filter((p) => p.category === cat.name).length;
      const inputId = `cat-check-${cat.id}`;
      const checkbox = createElement('input', {
        className: 'check-option__input',
        attrs: {
          type: 'checkbox',
          id: inputId,
          name: 'category',
          value: cat.name,
          checked: state.categories.has(cat.name),
        },
      });

      checkbox.addEventListener('change', () => {
        if (checkbox.checked) state.categories.add(cat.name);
        else state.categories.delete(cat.name);
        applyFiltersAndRender();
      });

      const label = createElement('label', { className: 'check-option', attrs: { for: inputId } }, [
        createElement('span', { className: 'check-option__left' }, [
          checkbox,
          createElement('span', { text: cat.name }),
        ]),
        createElement('span', { className: 'check-option__count', text: String(count) }),
      ]);

      fragment.append(label);
    }

    categoryListEl.replaceChildren(fragment);
  }

  function validatePriceRange() {
    const rawMin = state.minPrice.trim();
    const rawMax = state.maxPrice.trim();
    const min = rawMin === '' ? null : Number(rawMin);
    const max = rawMax === '' ? null : Number(rawMax);

    let errorMessage = '';
    if (min !== null && (!Number.isFinite(min) || min < 0)) {
      errorMessage = 'Minimum price must be $0 or higher.';
    } else if (max !== null && (!Number.isFinite(max) || max < 0)) {
      errorMessage = 'Maximum price must be $0 or higher.';
    } else if (min !== null && max !== null && min > max) {
      errorMessage = 'Minimum price cannot exceed maximum price.';
    }

    if (priceErrorEl) {
      priceErrorEl.textContent = errorMessage;
      priceErrorEl.hidden = !errorMessage;
    }

    minPriceInput?.setAttribute('aria-invalid', String(Boolean(errorMessage && min !== null)));
    maxPriceInput?.setAttribute('aria-invalid', String(Boolean(errorMessage && max !== null)));

    return { valid: !errorMessage, min, max };
  }

  function hasActiveFilters() {
    return (
      state.query.trim() !== '' ||
      state.categories.size > 0 ||
      state.minPrice.trim() !== '' ||
      state.maxPrice.trim() !== '' ||
      state.sort !== 'featured'
    );
  }

  function renderActiveChips() {
    if (!activeChipsEl) return;
    const chips = [];

    if (state.query.trim()) {
      chips.push({
        label: `Search: "${state.query.trim()}"`,
        onRemove: () => {
          state.query = '';
          if (searchInput) searchInput.value = '';
          applyFiltersAndRender();
        },
      });
    }

    for (const cat of state.categories) {
      chips.push({
        label: cat,
        onRemove: () => {
          state.categories.delete(cat);
          const box = categoryListEl?.querySelector(`input[value="${cat}"]`);
          if (box) box.checked = false;
          applyFiltersAndRender();
        },
      });
    }

    if (state.minPrice.trim() !== '') {
      chips.push({
        label: `Min: ${formatCurrency(Number(state.minPrice))}`,
        onRemove: () => {
          state.minPrice = '';
          if (minPriceInput) minPriceInput.value = '';
          applyFiltersAndRender();
        },
      });
    }

    if (state.maxPrice.trim() !== '') {
      chips.push({
        label: `Max: ${formatCurrency(Number(state.maxPrice))}`,
        onRemove: () => {
          state.maxPrice = '';
          if (maxPriceInput) maxPriceInput.value = '';
          applyFiltersAndRender();
        },
      });
    }

    if (chips.length === 0) {
      activeChipsEl.hidden = true;
      activeChipsEl.replaceChildren();
      return;
    }

    activeChipsEl.hidden = false;
    const fragment = document.createDocumentFragment();
    for (const chip of chips) {
      const btn = createElement('button', {
        className: 'filter-chip',
        attrs: { type: 'button', 'aria-label': `Remove filter ${chip.label}` },
      }, [
        createElement('span', { text: chip.label }),
        createElement('span', { attrs: { 'aria-hidden': 'true' }, text: '×' }),
      ]);
      btn.addEventListener('click', chip.onRemove);
      fragment.append(btn);
    }
    activeChipsEl.replaceChildren(fragment);
  }

  function clearAllFilters() {
    state.query = '';
    state.categories.clear();
    state.minPrice = '';
    state.maxPrice = '';
    state.sort = 'featured';

    if (searchInput) searchInput.value = '';
    if (minPriceInput) minPriceInput.value = '';
    if (maxPriceInput) maxPriceInput.value = '';
    if (sortSelect) sortSelect.value = 'featured';

    categoryListEl?.querySelectorAll('input[type="checkbox"]').forEach((box) => {
      box.checked = false;
    });

    applyFiltersAndRender();
  }

  function applyFiltersAndRender() {
    if (hasCatalogError) return;

    const active = hasActiveFilters();
    if (clearFiltersBtn) clearFiltersBtn.disabled = !active;
    if (searchClearBtn) searchClearBtn.hidden = state.query.trim() === '';

    setQueryParams({
      q: state.query.trim(),
      category: state.categories.size > 0 ? Array.from(state.categories).join(',') : '',
      min: state.minPrice.trim(),
      max: state.maxPrice.trim(),
      sort: state.sort === 'featured' ? '' : state.sort,
    });

    renderActiveChips();

    const { valid, min, max } = validatePriceRange();
    if (!valid) {
      if (resultsCountEl) {
        resultsCountEl.textContent = 'Adjust the price range to view matching products.';
      }
      return;
    }

    const q = state.query.trim().toLowerCase();

    const filtered = allProducts.filter((product) => {
      if (state.categories.size > 0 && !state.categories.has(product.category)) {
        return false;
      }

      if (min !== null && product.price < min) {
        return false;
      }

      if (max !== null && product.price > max) {
        return false;
      }

      if (q) {
        const haystack = [
          product.name,
          product.category,
          product.description,
          product.material,
          product.sku,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const sorter = SORT_MODES[state.sort] || SORT_MODES.featured;
    const sorted = [...filtered].sort(sorter);

    if (resultsCountEl) {
      resultsCountEl.replaceChildren(
        'Showing ',
        createElement('strong', { text: String(sorted.length) }),
        ` of ${allProducts.length} ${allProducts.length === 1 ? 'product' : 'products'}`
      );
    }

    if (liveAnnouncerEl) {
      liveAnnouncerEl.textContent = `${sorted.length} ${sorted.length === 1 ? 'product' : 'products'} displayed.`;
    }

    if (sorted.length === 0) {
      renderEmptyState(gridEl, clearAllFilters);
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const product of sorted) {
      fragment.append(renderProductCard(product, openQuickView));
    }
    gridEl.replaceChildren(fragment);
  }

  function loadCatalog() {
    hasCatalogError = false;
    renderSkeletons(gridEl, 6);

    // Brief async hydration to showcase clean loading state & avoid blocking main thread
    setTimeout(() => {
      const simulateError = getQueryParam('simulateError') === '1';
      if (simulateError) {
        hasCatalogError = true;
        if (resultsCountEl) resultsCountEl.textContent = 'Catalog unavailable';
        renderErrorState(
          gridEl,
          'Simulated storage error triggered. Click below to restore the catalog from seed data.',
          () => {
            setQueryParams({ simulateError: '' });
            allProducts = resetCatalogProducts();
            hasCatalogError = false;
            renderCategoryCheckboxes();
            applyFiltersAndRender();
          }
        );
        return;
      }

      const { products, error } = getCatalogProducts();
      if (error) {
        hasCatalogError = true;
        if (resultsCountEl) resultsCountEl.textContent = 'Catalog unavailable';
        renderErrorState(
          gridEl,
          'Stored catalog data could not be read. Restore default demo products to continue browsing.',
          () => {
            allProducts = resetCatalogProducts();
            hasCatalogError = false;
            renderCategoryCheckboxes();
            applyFiltersAndRender();
          }
        );
        return;
      }

      allProducts = products;
      renderCategoryCheckboxes();
      applyFiltersAndRender();
    }, 140);
  }

  // Event Wiring
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    applyFiltersAndRender();
  });

  const debouncedSearch = debounce(() => {
    applyFiltersAndRender();
  }, 150);

  searchInput?.addEventListener('input', () => {
    state.query = searchInput.value;
    if (searchClearBtn) searchClearBtn.hidden = state.query.trim() === '';
    debouncedSearch();
  });

  searchClearBtn?.addEventListener('click', () => {
    state.query = '';
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    applyFiltersAndRender();
  });

  const debouncedPrice = debounce(() => applyFiltersAndRender(), 120);

  minPriceInput?.addEventListener('input', () => {
    state.minPrice = minPriceInput.value;
    debouncedPrice();
  });

  maxPriceInput?.addEventListener('input', () => {
    state.maxPrice = maxPriceInput.value;
    debouncedPrice();
  });

  sortSelect?.addEventListener('change', () => {
    state.sort = sortSelect.value;
    applyFiltersAndRender();
  });

  clearFiltersBtn?.addEventListener('click', clearAllFilters);

  window.addEventListener('storage', (event) => {
    if (event.key === 'shopsphere_v1_products') {
      allProducts = getCatalogProducts().products;
      renderCategoryCheckboxes();
      applyFiltersAndRender();
    }
  });

  const yearEl = document.getElementById('current-year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  loadCatalog();
}

initCatalogPage();
