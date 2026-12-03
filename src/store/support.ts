/** Browser capability detection (UI-side). Engines may also report CRYPTO_UNAVAILABLE / STORAGE_FAILED. */
export interface SupportInfo {
  indexedDB: boolean;
  subtleCrypto: boolean;
}

export function detectSupport(): SupportInfo {
  let idb = false;
  try {
    idb = typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    idb = false;
  }
  const subtle =
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.subtle !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function';
  return { indexedDB: idb, subtleCrypto: subtle };
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}
