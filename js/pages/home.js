import { CATEGORIES } from '../data/products.js';
import { getCatalogProducts } from '../core/store.js';
import { createElement } from '../core/utils.js';
import { initNavbar } from '../components/navbar.js';
import { initCartDrawer } from '../components/cart-drawer.js';
import { initWishlistDrawer } from '../components/wishlist-drawer.js';
import { renderProductCard } from '../components/product-card.js';
import { createQuickViewController } from '../components/quick-view.js';

const FALLBACK_IMAGE = './assets/images/placeholder-product.svg';

/**
 * Render the 4 core ShopSphere category cards linking to catalog.html?category=...
 */
function renderCategories(products) {
  const container = document.getElementById('category-grid');
  if (!container) return;

  const fragment = document.createDocumentFragment();

  for (const category of CATEGORIES) {
    const count = products.filter((p) => p.category === category.name).length;
    const imgClasses = category.studioCutout
      ? 'category-card__img category-card__img--cutout'
      : 'category-card__img';

    const img = createElement('img', {
      className: imgClasses,
      attrs: {
        src: category.image,
        alt: category.alt,
        width: '800',
        height: '600',
        loading: 'lazy',
        decoding: 'async',
      },
    });

    img.addEventListener('error', () => {
      if (img.getAttribute('src') !== FALLBACK_IMAGE) {
        img.setAttribute('src', FALLBACK_IMAGE);
      }
    });

    const titleLink = createElement('a', {
      className: 'category-card__link',
      text: category.name,
      attrs: { href: `./catalog.html?category=${encodeURIComponent(category.name)}` },
    });

    const title = createElement('h3', { className: 'category-card__title' }, [titleLink]);
    const countEl = createElement('p', {
      className: 'category-card__count',
      text: `${count} ${count === 1 ? 'object' : 'objects'}`,
    });

    const arrow = createElement('span', {
      className: 'category-card__arrow',
      attrs: { 'aria-hidden': 'true' },
      text: '→',
    });

    const card = createElement('article', { className: 'category-card' }, [
      createElement('div', { className: 'category-card__media' }, [img]),
      createElement('div', { className: 'category-card__body' }, [
        createElement('div', {}, [title, countEl]),
        arrow,
      ]),
    ]);

    fragment.append(card);
  }

  container.replaceChildren(fragment);
}

/**
 * Render featured products filtered by category.
 */
function renderFeaturedProducts(products, activeCategory, openQuickView) {
  const grid = document.getElementById('featured-grid');
  const status = document.getElementById('featured-status');
  if (!grid) return;

  const featured = products.filter((p) => p.featured);
  const items =
    activeCategory === 'All'
      ? featured.slice(0, 6)
      : products.filter((p) => p.category === activeCategory).slice(0, 6);

  if (items.length === 0) {
    grid.replaceChildren(
      createElement('div', {
        className: 'state-card',
        text: 'No featured objects found in this category.',
      })
    );
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const product of items) {
    fragment.append(renderProductCard(product, openQuickView));
  }
  grid.replaceChildren(fragment);

  if (status) {
    status.textContent = `Showing ${items.length} curated ${items.length === 1 ? 'object' : 'objects'} in ${activeCategory}.`;
  }
}

function initHomePage() {
  initNavbar();
  initCartDrawer();
  initWishlistDrawer();

  const { products } = getCatalogProducts();
  const openQuickView = createQuickViewController();
  const filterButtons = Array.from(document.querySelectorAll('.filter-pill'));
  let activeCategory = 'All';

  function setCategory(nextCategory) {
    activeCategory = nextCategory;
    for (const btn of filterButtons) {
      const isMatch = btn.dataset.category === nextCategory;
      btn.setAttribute('aria-pressed', String(isMatch));
    }
    renderFeaturedProducts(products, activeCategory, openQuickView);
  }

  for (const btn of filterButtons) {
    btn.addEventListener('click', () => {
      setCategory(btn.dataset.category || 'All');
    });
  }

  renderCategories(products);
  renderFeaturedProducts(products, activeCategory, openQuickView);

  window.addEventListener('storage', (event) => {
    if (event.key === 'shopsphere_v1_products') {
      const latest = getCatalogProducts().products;
      renderCategories(latest);
      renderFeaturedProducts(latest, activeCategory, openQuickView);
    }
  });

  const yearEl = document.getElementById('current-year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
}

initHomePage();
