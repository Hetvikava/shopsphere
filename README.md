# ShopSphere

A responsive e-commerce storefront and client-side business management dashboard built with **semantic HTML5, CSS3, vanilla JavaScript ES6+ modules, `localStorage`, and Chart.js**—with zero frontend frameworks or build steps.

---

## Project Overview

ShopSphere pairs a warm minimalist customer shopping experience (**warm ivory `#FAF8F5`**, **charcoal `#1C1F1D`**, and **forest green `#1B4332`**) with a separate operations dashboard (`admin.html`). Both views share a single `localStorage`-backed data layer (`js/core/store.js`), so product edits, inventory adjustments, checkout stock deductions, and order status updates synchronize seamlessly across the application.

> **Security & Honesty Notice:** ShopSphere is a frontend portfolio application. Checkout is explicitly simulated (no real payments or sensitive card data are processed), and the Admin Dashboard uses a clearly labelled **Demo Admin Mode** (client-side preview only, not real authentication).

---

## Features

### Customer Storefront
- **Editorial Homepage (`index.html`)**: Announcement bar, single-tree responsive popover navbar, hero showcase, 4 category collection cards, filterable featured products, atelier promotional banner, and footer.
- **Product Catalog (`catalog.html`)**: 19 curated products across **Electronics**, **Fashion**, **Home & Living**, and **Accessories** with live debounced search, multi-category filters, min/max price validation, sorting (`featured`, `price-asc`, `price-desc`, `rating-desc`, `newest`), dismissible filter chips, URL query sync, skeleton loading, empty states, and storage error recovery.
- **Product Details (`product.html`) & Quick View Modal**: Dedicated product pages (`?id=<productId>`) with material/dimension specs, stock badges, quantity stepper, wishlist toggle, and related items.
- **Persistent Shopping Bag & Wishlist Drawers**: Slide-over native `<dialog>` drawers with live header badge counts, complimentary shipping progress bar (`$150` threshold), subtotal/shipping/tax/total math, stock-capped quantity validation, move-to-bag, and confirmation modal before clearing the bag.
- **Simulated Checkout & Order History (`checkout.html`, `orders.html`)**: Accessible form validation (`blur` + `submit`), seasonal promo code (`SPHERE15` for 15% off), automatic inventory deduction, order confirmation receipt, and searchable/filterable order history.

### Admin Dashboard (`admin.html`)
- **Demo Admin Access Gate**: Clearly labelled client-side demo mode with one-click entry, exit, and **Reset Demo Data** confirmation.
- **Live KPIs & Chart.js Analytics**: Total Revenue, Total Orders, Product Count, and Low-Stock Alerts alongside three Chart.js charts (Sales Revenue Trend, Orders by Status, Revenue by Category) clearly distinguishing **Sample Historical Baseline** data from **Live Demo Checkout Orders**, with automatic tabular fallback if offline.
- **Product CRUD**: Create, edit, and delete products with form validation, studio image preset selector + live preview, and delete confirmation modal—syncing immediately with the storefront.
- **Inventory Management**: Filter by stock health (`All`, `Low Stock ≤ 5`, `Out of Stock`) with inline `−1`, `+5`, and direct quantity save controls.
- **Order Fulfillment**: Search/filter orders, inspect itemized order details, and update order status (`Pending` → `Processing` → `Shipped` → `Delivered` / `Cancelled`) in sync with `orders.html`.

---

## Technology Stack

- **HTML5**: Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<search>`, `<aside>`, `<footer>`), native `<dialog>` modals/drawers, and `popover="auto"` / `popover="manual"` overlays.
- **CSS3**: Custom design tokens (`tokens.css`), fluid `clamp()` typography, CSS Grid & Flexbox, `@container` responsive stacked tables, `aspect-ratio` media frames, `mix-blend-mode` studio cutouts, and `prefers-reduced-motion` support.
- **JavaScript (ES6+ Modules)**: Native `<script type="module">` architecture with safe DOM element creation (`textContent`), `CustomEvent` + `storage` cross-view sync, and `Intl.NumberFormat` currency formatting.
- **Persistence**: Browser `localStorage` (`shopsphere_v1_*` keys) with schema versioning and corrupt-data fallback.
- **Analytics**: [Chart.js v4.4.7](https://www.chartjs.org/) loaded non-blocking via jsDelivr CDN.

---

## Screenshots

> Add captured screenshots into `docs/screenshots/` and replace the placeholders below before publishing to GitHub:

| Desktop Storefront (`1280×800`) | Mobile Catalog (`390×844`) |
| :---: | :---: |
| ![ShopSphere Homepage Desktop](docs/screenshots/homepage-desktop.png) | ![ShopSphere Catalog Mobile](docs/screenshots/catalog-mobile.png) |

| Shopping Bag & Simulated Checkout | Admin Analytics & Product CRUD |
| :---: | :---: |
| ![ShopSphere Checkout](docs/screenshots/checkout-desktop.png) | ![ShopSphere Admin Dashboard](docs/screenshots/admin-desktop.png) |

---

## Folder Structure

```text
ShopSphere/
├── index.html                  # Customer homepage
├── catalog.html                # Searchable, filterable product catalog
├── product.html                # Product detail page (?id=...)
├── checkout.html               # Simulated checkout & order confirmation receipt
├── orders.html                 # Customer order history & status tracking
├── admin.html                  # Separate Demo Admin Dashboard
├── vercel.json                 # Zero-build static deployment & security headers
├── package.json                # Optional local preview script (`npm start`)
├── .gitignore
├── README.md
├── css/
│   ├── tokens.css              # Design tokens (ivory, charcoal, forest green)
│   ├── base.css                # Reset, focus styles, reduced motion, skip link
│   ├── layout.css              # Announcement bar, responsive navbar, footer
│   ├── components.css          # Buttons, badges, product cards, skeletons, states
│   ├── storefront.css          # Hero, categories, promo banner, quick-view modal
│   ├── catalog.css             # Filter sidebar, active chips, catalog grid
│   ├── drawers.css             # Cart/wishlist drawers, confirm modal, toasts
│   ├── pages.css               # Product details, checkout, confirmation, orders
│   └── admin.css               # Admin sidebar, KPIs, charts, responsive tables
├── js/
│   ├── core/
│   │   ├── storage.js          # Safe localStorage wrapper & versioned keys
│   │   ├── store.js            # Products, cart, wishlist, orders, CRUD & sync
│   │   ├── utils.js            # Currency formatting, safe DOM builder, debounce
│   │   └── validators.js       # Accessible blur/input/submit form validation
│   ├── data/
│   │   ├── products.js         # 19 curated products across 4 categories
│   │   └── orders-seed.js      # 8 pre-seeded historical baseline orders
│   ├── components/
│   │   ├── navbar.js           # ResizeObserver single-tree responsive navbar
│   │   ├── product-card.js     # Reusable card with wishlist & add-to-bag
│   │   ├── quick-view.js       # Quick-view <dialog> controller
│   │   ├── cart-drawer.js      # Slide-over shopping bag & clear confirmation
│   │   ├── wishlist-drawer.js  # Slide-over wishlist & move-to-bag
│   │   └── toast.js            # Non-intrusive popover="manual" notifications
│   └── pages/
│       ├── home.js             # Homepage hydration
│       ├── catalog.js          # Search, multi-filter, sort & URL sync
│       ├── product.js          # Product detail rendering & related objects
│       ├── checkout.js         # Form validation, promo codes & order creation
│       ├── orders.js           # Order history filtering & search
│       ├── admin.js            # Demo Admin gate, KPIs, CRUD, inventory, orders
│       └── admin-analytics.js  # Chart.js visualizations & offline fallback
└── assets/
    └── images/                 # Curated product photography, favicon & SVG fallback
```

---

## Local Setup

Because ShopSphere uses native ES6 modules (`<script type="module">`), browsers enforce CORS and block module imports when opened directly via `file://`. Serve the folder over a local HTTP server:

### Option 1: Node.js (`npm start` / `npx serve`)
```bash
git clone https://github.com/Hetvikava/shopsphere.git
cd shopsphere
npm start
```
Then open `http://127.0.0.1:4173/index.html` (Storefront) or `http://127.0.0.1:4173/admin.html` (Demo Admin).

### Option 2: Python Built-in Server
```bash
python -m http.server 4173
```

### Option 3: VS Code Live Server
Open the project folder in VS Code and click **Go Live** on `index.html`.

---

## GitHub & Vercel Deployment

1. **Push to GitHub**:
   ```bash
   git init
   git add .
   git commit -m "feat: initial release of ShopSphere storefront and demo admin"
   git branch -M main
   git remote add origin https://github.com/Hetvikava/shopsphere.git
   git push -u origin main
   ```
2. **Deploy to Vercel**:
   - Import the GitHub repository in the [Vercel Dashboard](https://vercel.com/new).
   - Leave **Framework Preset** as **Other** (no build command needed—`vercel.json` configures static root output with security and asset cache headers automatically).
   - Click **Deploy**.

---

## Limitations & Future Improvements

### Current Limitations
- **Client-Side Persistence Only**: All products, cart items, wishlists, and orders live in the browser's `localStorage` and do not persist across different browsers or devices.
- **Demo Authentication & Payments**: Admin access and checkout payment selection are simulated for portfolio demonstration only.

### Future Improvements
- Connect a REST/GraphQL backend (e.g., Node/Express or Supabase) with real database persistence and server-side inventory locking.
- Add role-based authentication and server-validated session tokens for the Admin Dashboard.
- Integrate a sandbox payment gateway (e.g., Stripe Checkout) and email order confirmations.
- Add multi-currency formatting and light/dark theme toggle support.
