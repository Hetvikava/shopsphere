/**
 * Responsive Single-Tree Navbar Component
 * Dynamically toggles inline (.is-wide) vs collapsed popover layout based on row fit.
 */

export function initNavbar() {
  const header = document.querySelector('.site-header');
  const inner = header?.querySelector('.header-inner');
  const menu = document.getElementById('site-menu');
  const menuBtn = header?.querySelector('.menu-button');

  if (!header || !inner || !menu || !menuBtn) return;

  // Conditionally load popover polyfill only when native Popover API is unavailable
  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    import('https://unpkg.com/@oddbird/popover-polyfill@0.6.1/dist/popover.min.js').catch(() => {
      // Fallback: basic click toggle if offline without native Popover API
      menuBtn.addEventListener('click', () => {
        const isOpen = menu.classList.toggle(':popover-open');
        menuBtn.setAttribute('aria-expanded', String(isOpen));
      });
    });
  }

  let lastCollapsedWidth = 0;

  function syncLayout() {
    const wasWide = header.classList.contains('is-wide');
    const currentWidth = header.getBoundingClientRect().width;

    // When collapsed, only re-measure if header grew wider to avoid layout thrashing
    if (!wasWide && currentWidth <= lastCollapsedWidth && lastCollapsedWidth > 0) {
      return;
    }

    const wasOpen = !wasWide && menu.matches(':popover-open');

    header.classList.add('is-measuring');
    header.classList.add('is-wide');

    const fitsInline = inner.scrollWidth <= inner.clientWidth + 1;

    if (fitsInline) {
      menu.removeAttribute('popover');
      menuBtn.setAttribute('aria-expanded', 'false');
    } else {
      header.classList.remove('is-wide');
      menu.setAttribute('popover', 'auto');
      lastCollapsedWidth = currentWidth;
      if (wasOpen && typeof menu.showPopover === 'function') {
        try {
          menu.showPopover();
        } catch {
          // Ignore if already open or polyfill pending
        }
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove('is-measuring');
    });
  }

  // Keep aria-expanded synced with native popover state
  menu.addEventListener('toggle', (event) => {
    menuBtn.setAttribute('aria-expanded', String(event.newState === 'open'));
  });

  // Close mobile popover cleanly when an in-page navigation link is clicked
  menu.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    if (!header.classList.contains('is-wide') && typeof menu.hidePopover === 'function') {
      try {
        menu.hidePopover();
      } catch {
        menu.classList.remove(':popover-open');
      }
    }
  });

  const observer = new ResizeObserver(() => syncLayout());
  observer.observe(header);
  observer.observe(menu);

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => syncLayout());
  }

  syncLayout();
}
