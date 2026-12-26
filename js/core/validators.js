/**
 * Accessible form validation helpers following Modern Web Guidance:
 * - Validate on blur after user interaction (or on submit)
 * - Clear error states on input as soon as corrected
 * - Sync aria-invalid and aria-describedby cleanly
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Validate a single form field against HTML5 constraints and custom rules.
 * @param {HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement} field
 * @returns {string} Empty string if valid, otherwise human-readable error message.
 */
export function getFieldValidationMessage(field) {
  const value = field.value.trim();
  const label = field.dataset.label || field.name || 'This field';

  if (field.hasAttribute('required') && value === '') {
    return `${label} is required.`;
  }

  if (field.type === 'email' && value !== '' && !EMAIL_PATTERN.test(value)) {
    return 'Enter an email address in the format you@example.com.';
  }

  const minLen = field.getAttribute('minlength');
  if (minLen && value !== '' && value.length < Number(minLen)) {
    return `${label} must be at least ${minLen} characters.`;
  }

  if (!field.validity.valid && field.validationMessage) {
    return field.validationMessage;
  }

  return '';
}

function linkErrorDescribedBy(field, errorId, shown) {
  if (!errorId) return;
  const ids = (field.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) field.setAttribute('aria-describedby', ids.join(' '));
  else field.removeAttribute('aria-describedby');
}

/**
 * Bind accessible blur/input/submit validation to a <form>.
 * @param {HTMLFormElement} form
 * @param {() => void} onValidSubmit
 */
export function bindFormValidation(form, onValidSubmit) {
  const touched = new WeakSet();
  const controls = () => Array.from(form.querySelectorAll('input, select, textarea'));

  function validateField(field, showError = true) {
    const errorId = field.dataset.error;
    const errorEl = errorId ? document.getElementById(errorId) : null;
    const message = getFieldValidationMessage(field);
    const isInvalid = Boolean(message);

    if (showError || !isInvalid) {
      field.setAttribute('aria-invalid', String(isInvalid));
      field.classList.toggle('is-invalid', isInvalid);
      linkErrorDescribedBy(field, errorId, isInvalid);
      if (errorEl) {
        errorEl.textContent = message;
        errorEl.hidden = !isInvalid;
      }
    }

    return !isInvalid;
  }

  form.addEventListener(
    'blur',
    (event) => {
      const target = event.target;
      if (!target.matches?.('input, select, textarea')) return;
      if (touched.has(target) || target.value.trim() !== '') {
        validateField(target, true);
      }
    },
    true
  );

  form.addEventListener('input', (event) => {
    const target = event.target;
    if (!target.matches?.('input, select, textarea')) return;
    touched.add(target);
    if (target.getAttribute('aria-invalid') === 'true') {
      validateField(target, true);
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    let firstInvalid = null;

    for (const field of controls()) {
      if (field.disabled || field.type === 'radio' || field.type === 'hidden') continue;
      touched.add(field);
      const valid = validateField(field, true);
      if (!valid && !firstInvalid) {
        firstInvalid = field;
      }
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    onValidSubmit();
  });
}
