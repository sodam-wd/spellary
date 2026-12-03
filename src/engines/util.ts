/**
 * Small pure helpers shared by the engines and the repository.
 * No UI or storage dependencies.
 */

import { CHARS_BY_LANGUAGE, LANGUAGES, type CharId, type Language } from '../domain/types';

export const ALL_CHARS: readonly CharId[] = [
  ...CHARS_BY_LANGUAGE.ko,
  ...CHARS_BY_LANGUAGE.en,
  ...CHARS_BY_LANGUAGE.num,
];
const CHAR_SET: ReadonlySet<string> = new Set(ALL_CHARS);

export const isCharId = (v: unknown): v is CharId => typeof v === 'string' && CHAR_SET.has(v);
export const isLanguage = (v: unknown): v is Language =>
  typeof v === 'string' && (LANGUAGES as readonly string[]).includes(v);

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** Plain JSON-like object (no class instances, no arrays). */
export function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

/**
 * Plain object whose own keys are all in `allowed` (and none forbidden).
 * `required` keys must be present.
 */
export function hasOnlyKeys(
  v: unknown,
  allowed: readonly string[],
  required: readonly string[] = allowed,
): v is Record<string, unknown> {
  if (!isPlainObject(v)) return false;
  const keys = Object.keys(v);
  for (const k of keys) {
    if (FORBIDDEN_KEYS.has(k) || !allowed.includes(k)) return false;
  }
  for (const k of required) {
    if (!Object.prototype.hasOwnProperty.call(v, k)) return false;
  }
  return true;
}

export const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** Validate a language list: non-empty, unique, known. Returns canonical order. */
export function cleanLanguages(v: unknown): Language[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > LANGUAGES.length) return null;
  const set = new Set<Language>();
  for (const l of v) {
    if (!isLanguage(l) || set.has(l)) return null;
    set.add(l);
  }
  return LANGUAGES.filter((l) => set.has(l));
}

/** Deterministic JSON: object keys sorted recursively. */
export function canonicalJson(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  const obj = v as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

/** Max nesting depth of a parsed JSON value. Stops early beyond `limit`. */
export function exceedsDepth(v: unknown, limit: number, depth = 0): boolean {
  if (depth > limit) return true;
  if (v === null || typeof v !== 'object') return false;
  const values = Array.isArray(v) ? v : Object.values(v as Record<string, unknown>);
  for (const c of values) if (exceedsDepth(c, limit, depth + 1)) return true;
  return false;
}

/** Any own key named __proto__/constructor/prototype anywhere in the tree. */
export function hasForbiddenKey(v: unknown): boolean {
  if (v === null || typeof v !== 'object') return false;
  if (Array.isArray(v)) return v.some(hasForbiddenKey);
  for (const k of Object.keys(v as object)) {
    if (FORBIDDEN_KEYS.has(k)) return true;
    if (hasForbiddenKey((v as Record<string, unknown>)[k])) return true;
  }
  return false;
}

/* ---------------- base64url ---------------- */

export function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Strict base64url decoder; returns null on any invalid character or length. */
export function base64UrlToBytes(s: string): Uint8Array | null {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1) return null;
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  try {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

export const utf8Encode = (s: string): Uint8Array => new TextEncoder().encode(s);
/** Fatal UTF-8 decoding; null on malformed input. */
export function utf8Decode(b: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return null;
  }
}

/* ---------------- seeded PRNG ---------------- */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
