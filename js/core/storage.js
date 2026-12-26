/**
 * Safe LocalStorage wrapper with JSON serialization and error resilience.
 */

export const STORAGE_KEYS = {
  PRODUCTS: 'shopsphere_v1_products',
  CART: 'shopsphere_v1_cart',
  WISHLIST: 'shopsphere_v1_wishlist',
  ORDERS: 'shopsphere_v1_orders',
  ADMIN_SESSION: 'shopsphere_v1_admin_session',
  SCHEMA_VERSION: 'shopsphere_v1_schema',
};

export const CURRENT_SCHEMA_VERSION = '2026-12-18-catalog-v1';

/**
 * Read and parse a JSON value from localStorage safely.
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @returns {{ value: T, error: Error | null }}
 */
export function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) {
      return { value: fallback, error: null };
    }
    const parsed = JSON.parse(raw);
    return { value: parsed, error: null };
  } catch (error) {
    return { value: fallback, error };
  }
}

/**
 * Serialize and persist a value to localStorage safely.
 * @param {string} key
 * @param {unknown} value
 * @returns {{ ok: boolean, error: Error | null }}
 */
export function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return { ok: true, error: null };
  } catch (error) {
    return { ok: false, error };
  }
}
