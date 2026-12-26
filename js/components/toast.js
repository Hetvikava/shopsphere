import { createElement } from '../core/utils.js';

let regionEl = null;

function ensureToastRegion() {
  if (regionEl && document.body.contains(regionEl)) return regionEl;
  regionEl = createElement('div', {
    className: 'toast-region',
    attrs: {
      id: 'toast-region',
      role: 'region',
      'aria-label': 'Notifications',
    },
  });
  document.body.append(regionEl);
  return regionEl;
}

/**
 * Show a non-intrusive toast notification using popover="manual".
 * Avoids showing background toasts when a modal dialog already occupies the top layer.
 * @param {string} message
 * @param {{ variant?: 'success' | 'info' | 'warning' }} [options]
 */
export function showToast(message, options = {}) {
  // Suppress background toast when a modal dialog is open (per Modern Web Guidance)
  if (document.querySelector('dialog[open]')) {
    return;
  }

  const region = ensureToastRegion();
  const variant = options.variant || 'success';

  const closeBtn = createElement('button', {
    className: 'toast__close',
    text: '×',
    attrs: { type: 'button', 'aria-label': 'Dismiss notification' },
  });

  const toast = createElement(
    'div',
    {
      className: `toast toast--${variant}`,
      attrs: { popover: 'manual', role: 'status', 'aria-live': 'polite' },
    },
    [
      createElement('span', { className: 'toast__dot', attrs: { 'aria-hidden': 'true' } }),
      createElement('span', { className: 'toast__text', text: message }),
      closeBtn,
    ]
  );

  region.append(toast);

  if (typeof toast.showPopover === 'function') {
    try {
      toast.showPopover();
    } catch {
      toast.classList.add('is-visible');
    }
  } else {
    toast.classList.add('is-visible');
  }

  let dismissTimer;
  const dismiss = () => {
    clearTimeout(dismissTimer);
    if (typeof toast.hidePopover === 'function') {
      try {
        toast.hidePopover();
      } catch {
        // Ignore if already hidden
      }
    }
    toast.remove();
  };

  closeBtn.addEventListener('click', dismiss);

  // Pause auto-dismiss while pointer or keyboard focus is inside the toast
  const scheduleDismiss = () => {
    clearTimeout(dismissTimer);
    dismissTimer = setTimeout(dismiss, 3400);
  };

  toast.addEventListener('mouseenter', () => clearTimeout(dismissTimer));
  toast.addEventListener('focusin', () => clearTimeout(dismissTimer));
  toast.addEventListener('mouseleave', scheduleDismiss);
  toast.addEventListener('focusout', scheduleDismiss);

  scheduleDismiss();
}
