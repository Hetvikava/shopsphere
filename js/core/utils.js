/**
 * Shared utility helpers for ShopSphere ES6+ modules.
 */

const wholeCurrencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const centsCurrencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Format a numeric dollar value safely (whole dollars without trailing .00, cents always 2 digits).
 * @param {number} value
 * @returns {string}
 */
export function formatCurrency(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '$0';
  const isWhole = Math.abs(num - Math.round(num)) < 0.005;
  return isWhole ? wholeCurrencyFormatter.format(num) : centsCurrencyFormatter.format(num);
}

/**
 * Create a DOM element safely using properties, attributes, and children.
 * @param {string} tag
 * @param {object} [options]
 * @param {Array<Node|string>} [children]
 * @returns {HTMLElement}
 */
export function createElement(tag, options = {}, children = []) {
  const element = document.createElement(tag);

  if (options.className) {
    element.className = options.className;
  }

  if (options.text !== undefined) {
    element.textContent = options.text;
  }

  if (options.attrs) {
    for (const [key, val] of Object.entries(options.attrs)) {
      if (val !== undefined && val !== null && val !== false) {
        element.setAttribute(key, val === true ? '' : String(val));
      }
    }
  }

  if (options.dataset) {
    for (const [key, val] of Object.entries(options.dataset)) {
      if (val !== undefined && val !== null) {
        element.dataset[key] = String(val);
      }
    }
  }

  for (const child of children) {
    if (child !== null && child !== undefined) {
      element.append(child);
    }
  }

  return element;
}

/**
 * Debounce a callback by the specified delay in milliseconds.
 * @param {Function} fn
 * @param {number} [delay=200]
 * @returns {Function}
 */
export function debounce(fn, delay = 200) {
  let timerId;
  return (...args) => {
    clearTimeout(timerId);
    timerId = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Read a URL search parameter cleanly.
 * @param {string} key
 * @returns {string}
 */
export function getQueryParam(key) {
  try {
    return new URLSearchParams(window.location.search).get(key) || '';
  } catch {
    return '';
  }
}

/**
 * Synchronize URL query parameters without reloading the page.
 * @param {Record<string, string | number | null | undefined>} params
 */
export function setQueryParams(params) {
  try {
    const url = new URL(window.location.href);
    for (const [key, val] of Object.entries(params)) {
      if (val === undefined || val === null || val === '' || val === 'All') {
        url.searchParams.delete(key);
      } else {
        url.searchParams.set(key, String(val));
      }
    }
    window.history.replaceState({}, '', url);
  } catch {
    // Ignore in restricted history contexts
  }
}

/**
 * Progressive light-dismiss fallback for <dialog closedby="any"> on browsers without closedBy support.
 * @param {HTMLDialogElement | null} dialog
 */
export function installDialogLightDismiss(dialog) {
  if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
  const isOutside = (e) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  dialog.addEventListener('pointerdown', (e) => {
    pressedOutside = isOutside(e);
  });
  dialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && isOutside(e)) dialog.close();
  });
}
