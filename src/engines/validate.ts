/**
 * Strict validators for untrusted data (files, links, copy codes, storage).
 * Each returns a clean copy built only from allowed fields, or an error string.
 */

import {
  COVER_COLORS,
  COVER_EMBLEMS,
  COVER_METALS,
  LETTER_SCHEMA_VERSION,
  LIMITS,
  SCHEMA_VERSION,
  type AttachedBook,
  type BookCover,
  type EncryptedPayload,
  type Glyph,
  type Letter,
  type LetterSchemaVersion,
  type Mapping,
  type SealMode,
  type Snapshot,
  type SpellbookFile,
  type Token,
} from '../domain/types';
import { validateGlyph } from './rune';
import { base64UrlToBytes, cleanLanguages, hasOnlyKeys, isCharId, isInt, isPlainObject } from './util';

export type V<T> = { ok: true; value: T } | { ok: false; reason: string };
const good = <T>(value: T): V<T> => ({ ok: true, value });
const bad = <T>(reason: string): V<T> => ({ ok: false, reason });

export const ID_RE = /^[A-Za-z0-9-]{1,64}$/;
export const MAX_VERSION = 1_000_000;
export const MAX_SNAPSHOTS = 1000;
export const MAX_TOKENS = LIMITS.messageUnits;
export const MIN_ITERATIONS = 1000;
export const MAX_ITERATIONS = 2_000_000;
/** Letter schema versions this build can read (D78: v1 read-only, v2 written). */
export const LETTER_VERSIONS: readonly LetterSchemaVersion[] = [1, LETTER_SCHEMA_VERSION];
/** Upper bound for a packed token string (10000 tokens of the longest shape plus fingerprint). */
export const MAX_PACKED_CHARS = LIMITS.messageUnits * 9 + 2;
/** Max ciphertext length in base64url chars (bounded by file size anyway). */
const MAX_CT_CHARS = Math.ceil((LIMITS.fileBytes * 4) / 3);

const SEAL_MODES: readonly SealMode[] = ['plain', 'spell', 'riddle'];
const isTimestamp = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e15;

export function validateCover(v: unknown): V<BookCover> {
  if (!hasOnlyKeys(v, ['color', 'emblem', 'metal'])) return bad('cover fields');
  if (!(COVER_COLORS as readonly unknown[]).includes(v.color)) return bad('cover.color');
  if (!(COVER_EMBLEMS as readonly unknown[]).includes(v.emblem)) return bad('cover.emblem');
  if (!(COVER_METALS as readonly unknown[]).includes(v.metal)) return bad('cover.metal');
  return good({ color: v.color, emblem: v.emblem, metal: v.metal } as BookCover);
}

export function validateBookName(v: unknown): V<string> {
  if (typeof v !== 'string') return bad('name type');
  const name = v.trim();
  if (name.length < 1 || name.length > LIMITS.bookName) return bad('name length');
  return good(name);
}

export function validateMapping(v: unknown): V<Mapping> {
  if (!isPlainObject(v)) return bad('mapping type');
  const out: Mapping = {};
  for (const k of Object.keys(v)) {
    if (!isCharId(k)) return bad(`mapping key ${k.slice(0, 8)}`);
    const g = validateGlyph(v[k]);
    if (!g.ok) return bad(`mapping[${k}]: ${g.error.detail ?? ''}`);
    out[k] = g.value;
  }
  return good(out);
}

export function validateSnapshot(v: unknown): V<Snapshot> {
  if (!hasOnlyKeys(v, ['bookId', 'version', 'enabledLanguages', 'mapping', 'createdAt'])) return bad('snapshot fields');
  if (typeof v.bookId !== 'string' || !ID_RE.test(v.bookId)) return bad('snapshot.bookId');
  if (!isInt(v.version, 1, MAX_VERSION)) return bad('snapshot.version');
  const langs = cleanLanguages(v.enabledLanguages);
  if (!langs) return bad('snapshot.enabledLanguages');
  const m = validateMapping(v.mapping);
  if (!m.ok) return m;
  if (!isTimestamp(v.createdAt)) return bad('snapshot.createdAt');
  return good({ bookId: v.bookId, version: v.version, enabledLanguages: langs, mapping: m.value, createdAt: v.createdAt });
}

function validateBookHeader(v: unknown): V<{ id: string; name: string; cover: BookCover }> {
  if (!hasOnlyKeys(v, ['id', 'name', 'cover'])) return bad('book fields');
  if (typeof v.id !== 'string' || !ID_RE.test(v.id)) return bad('book.id');
  const name = validateBookName(v.name);
  if (!name.ok) return name;
  const cover = validateCover(v.cover);
  if (!cover.ok) return cover;
  return good({ id: v.id, name: name.value, cover: cover.value });
}

/** Body of a .spellbook file (schemaVersion already checked by the caller). */
export function validateSpellbook(v: unknown): V<SpellbookFile> {
  if (!hasOnlyKeys(v, ['format', 'schemaVersion', 'book', 'snapshots'])) return bad('spellbook fields');
  if (v.format !== 'spellbook') return bad('format');
  if (v.schemaVersion !== SCHEMA_VERSION) return bad('schemaVersion');
  const book = validateBookHeader(v.book);
  if (!book.ok) return book;
  if (!Array.isArray(v.snapshots) || v.snapshots.length < 1 || v.snapshots.length > MAX_SNAPSHOTS)
    return bad('snapshots count');
  const snapshots: Snapshot[] = [];
  const versions = new Set<number>();
  for (const s of v.snapshots) {
    const snap = validateSnapshot(s);
    if (!snap.ok) return snap;
    if (snap.value.bookId !== book.value.id) return bad('snapshot.bookId mismatch');
    if (versions.has(snap.value.version)) return bad('duplicate snapshot version');
    versions.add(snap.value.version);
    snapshots.push(snap.value);
  }
  snapshots.sort((a, b) => a.version - b.version);
  return good({ format: 'spellbook', schemaVersion: SCHEMA_VERSION, book: book.value, snapshots });
}

function validateGlyphList(v: unknown, min: number, max: number): V<Glyph[]> {
  if (!Array.isArray(v) || v.length < min || v.length > max) return bad('glyph list length');
  const out: Glyph[] = [];
  for (const g of v) {
    const c = validateGlyph(g);
    if (!c.ok) return bad(c.error.detail ?? 'glyph');
    out.push(c.value);
  }
  return good(out);
}

const JAMO_FORMS = ['compat', 'lead', 'vowel', 'tail'] as const;

export function validateToken(v: unknown): V<Token> {
  if (!isPlainObject(v)) return bad('token type');
  switch (v.t) {
    case 'g': {
      if (!hasOnlyKeys(v, ['t', 'g', 'upper'], ['t', 'g'])) return bad('g fields');
      if (v.upper !== undefined && typeof v.upper !== 'boolean') return bad('upper');
      const g = validateGlyph(v.g);
      if (!g.ok) return bad(g.error.detail ?? 'glyph');
      return good(v.upper === true ? { t: 'g', g: g.value, upper: true } : { t: 'g', g: g.value });
    }
    case 'syl': {
      if (!hasOnlyKeys(v, ['t', 'cho', 'jung', 'jong'])) return bad('syl fields');
      const cho = validateGlyphList(v.cho, 1, 2);
      const jung = validateGlyphList(v.jung, 1, 3);
      const jong = validateGlyphList(v.jong, 0, 2);
      if (!cho.ok) return cho;
      if (!jung.ok) return jung;
      if (!jong.ok) return jong;
      return good({ t: 'syl', cho: cho.value, jung: jung.value, jong: jong.value });
    }
    case 'jamo': {
      if (!hasOnlyKeys(v, ['t', 'form', 'g'])) return bad('jamo fields');
      if (!(JAMO_FORMS as readonly unknown[]).includes(v.form)) return bad('jamo form');
      const g = validateGlyphList(v.g, 1, 3);
      if (!g.ok) return g;
      return good({ t: 'jamo', form: v.form as (typeof JAMO_FORMS)[number], g: g.value });
    }
    case 'lit': {
      if (!hasOnlyKeys(v, ['t', 'v'])) return bad('lit fields');
      if (typeof v.v !== 'string' || v.v.length < 1 || v.v.length > LIMITS.messageUnits) return bad('lit value');
      return good({ t: 'lit', v: v.v });
    }
    default:
      return bad('token kind');
  }
}

export function validateTokens(v: unknown): V<Token[]> {
  if (!Array.isArray(v) || v.length < 1 || v.length > MAX_TOKENS) return bad('token count');
  const out: Token[] = [];
  for (const t of v) {
    const c = validateToken(t);
    if (!c.ok) return c;
    out.push(c.value);
  }
  return good(out);
}

export function validateEncryptedPayload(v: unknown): V<EncryptedPayload> {
  if (!hasOnlyKeys(v, ['alg', 'kdf', 'iterations', 'salt', 'iv', 'ct'])) return bad('payload fields');
  if (v.alg !== 'AES-256-GCM' || v.kdf !== 'PBKDF2-SHA256') return bad('alg/kdf');
  if (!isInt(v.iterations, MIN_ITERATIONS, MAX_ITERATIONS)) return bad('iterations');
  const salt = typeof v.salt === 'string' ? base64UrlToBytes(v.salt) : null;
  const iv = typeof v.iv === 'string' ? base64UrlToBytes(v.iv) : null;
  if (!salt || salt.length !== 16) return bad('salt');
  if (!iv || iv.length !== 12) return bad('iv');
  if (typeof v.ct !== 'string' || v.ct.length > MAX_CT_CHARS) return bad('ct length');
  const ct = base64UrlToBytes(v.ct);
  if (!ct || ct.length < 17) return bad('ct');
  return good({
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: v.iterations,
    salt: v.salt as string,
    iv: v.iv as string,
    ct: v.ct,
  });
}

export function validateAttachedBook(v: unknown): V<AttachedBook> {
  if (!hasOnlyKeys(v, ['book', 'snapshot'])) return bad('attachedBook fields');
  const book = validateBookHeader(v.book);
  if (!book.ok) return book;
  const snap = validateSnapshot(v.snapshot);
  if (!snap.ok) return snap;
  if (snap.value.bookId !== book.value.id) return bad('attachedBook id mismatch');
  return good({ book: book.value, snapshot: snap.value });
}

export function validateQuestion(v: unknown): V<string> {
  if (typeof v !== 'string') return bad('question type');
  const q = v.trim();
  if (q.length < 1 || q.length > LIMITS.question) return bad('question length');
  return good(q);
}

/** Body of a .spellletter (schemaVersion already checked by the caller). */
export function validateLetter(v: unknown): V<Letter> {
  if (
    !hasOnlyKeys(
      v,
      ['format', 'schemaVersion', 'bookId', 'bookVersion', 'mode', 'question', 'attachedBook', 'payload'],
      ['format', 'schemaVersion', 'bookId', 'bookVersion', 'mode', 'payload'],
    )
  )
    return bad('letter fields');
  if (v.format !== 'spellletter') return bad('format');
  if (!(LETTER_VERSIONS as readonly unknown[]).includes(v.schemaVersion)) return bad('schemaVersion');
  const schemaVersion = v.schemaVersion as LetterSchemaVersion;
  if (typeof v.bookId !== 'string' || !ID_RE.test(v.bookId)) return bad('bookId');
  if (!isInt(v.bookVersion, 1, MAX_VERSION)) return bad('bookVersion');
  if (!(SEAL_MODES as readonly unknown[]).includes(v.mode)) return bad('mode');
  const mode = v.mode as SealMode;
  const letter: Letter = {
    format: 'spellletter',
    schemaVersion,
    bookId: v.bookId,
    bookVersion: v.bookVersion,
    mode,
    payload: { packed: '' },
  };
  if (mode === 'riddle') {
    const q = validateQuestion(v.question);
    if (!q.ok) return q;
    letter.question = q.value;
  } else if (v.question !== undefined) {
    return bad('question outside riddle');
  }
  if (v.attachedBook !== undefined) {
    const a = validateAttachedBook(v.attachedBook);
    if (!a.ok) return a;
    if (a.value.book.id !== letter.bookId || a.value.snapshot.version !== letter.bookVersion)
      return bad('attachedBook does not match letter');
    letter.attachedBook = a.value;
  }
  if (mode === 'plain' && schemaVersion === 1) {
    if (!hasOnlyKeys(v.payload, ['tokens'])) return bad('plain payload');
    const t = validateTokens(v.payload.tokens);
    if (!t.ok) return t;
    letter.payload = { tokens: t.value };
  } else if (mode === 'plain') {
    // Structure is checked against the snapshot when the letter is opened (cipher.unpackTokens).
    if (!hasOnlyKeys(v.payload, ['packed'])) return bad('plain payload');
    const p = v.payload.packed;
    if (typeof p !== 'string' || p.length < 3 || p.length > MAX_PACKED_CHARS) return bad('packed');
    letter.payload = { packed: p };
  } else {
    const p = validateEncryptedPayload(v.payload);
    if (!p.ok) return p;
    letter.payload = p.value;
  }
  return good(letter);
}
