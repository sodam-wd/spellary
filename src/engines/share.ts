/**
 * Share Engine (T11): .spellbook / .spellletter JSON, compressed links and copy codes.
 * Every inbound path goes through size limits and strict schema validation.
 */

import { Inflate, deflateSync } from 'fflate';
import {
  LIMITS,
  SCHEMA_VERSION,
  err,
  ok,
  type Letter,
  type Result,
  type ShareEngineAPI,
  type SpellbookFile,
} from '../domain/types';
import {
  base64UrlToBytes,
  bytesToBase64Url,
  exceedsDepth,
  hasForbiddenKey,
  isPlainObject,
  utf8Decode,
  utf8Encode,
} from './util';
import { LETTER_VERSIONS, validateLetter, validateSpellbook } from './validate';

/** Copy codes written by this build (compact envelope, D78). */
export const COPY_PREFIX = 'SPL2.';
/** Legacy copy codes: base64url of the letter JSON (still readable). */
export const COPY_PREFIX_V1 = 'SPL1.';
const MAX_DEPTH = 16;
const INFLATE_CHUNK = 256;

const invalidFile = <T>(detail: string) => err<T>('INVALID_FILE', '파일 내용을 읽을 수 없어요. 올바른 Spellary 파일인지 확인해 주세요.', detail);
const tooLarge = <T>(detail: string) => err<T>('TOO_LARGE', '데이터가 너무 커서 열 수 없어요.', detail);
const unsupported = <T>(detail: string) =>
  err<T>('UNSUPPORTED_SCHEMA', '지원하지 않는 버전의 파일이에요. Spellary를 최신으로 열어 주세요.', detail);

/** Size, JSON, depth, prototype-key and schemaVersion checks shared by all parsers. */
function parseJsonEnvelope(text: string, format: 'spellbook' | 'spellletter'): Result<unknown> {
  if (typeof text !== 'string') return invalidFile('not text');
  // UTF-16 length is a cheap lower bound; exact UTF-8 size is checked next.
  if (text.length > LIMITS.fileBytes || utf8Encode(text).length > LIMITS.fileBytes) return tooLarge('file size');
  let data: unknown;
  try {
    data = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    return invalidFile('json parse');
  }
  if (!isPlainObject(data)) return invalidFile('root type');
  if (exceedsDepth(data, MAX_DEPTH)) return invalidFile('too deep');
  if (hasForbiddenKey(data)) return invalidFile('forbidden key');
  if (data.format !== format) return invalidFile('format');
  const accepted: readonly unknown[] = format === 'spellletter' ? LETTER_VERSIONS : [SCHEMA_VERSION];
  if (!accepted.includes(data.schemaVersion)) {
    return typeof data.schemaVersion === 'number' && Number.isInteger(data.schemaVersion) && data.schemaVersion > 0
      ? unsupported(`schemaVersion=${data.schemaVersion}`)
      : invalidFile('schemaVersion');
  }
  return ok(data);
}

export function serializeBook(file: SpellbookFile): string {
  return JSON.stringify(file, null, 2);
}

export function parseBook(text: string): Result<SpellbookFile> {
  const env = parseJsonEnvelope(text, 'spellbook');
  if (!env.ok) return env;
  const v = validateSpellbook(env.value);
  return v.ok ? ok(v.value) : invalidFile(v.reason);
}

export function serializeLetter(letter: Letter): string {
  return JSON.stringify(letter);
}

export function parseLetter(text: string): Result<Letter> {
  const env = parseJsonEnvelope(text, 'spellletter');
  if (!env.ok) return env;
  const v = validateLetter(env.value);
  return v.ok ? ok(v.value) : invalidFile(v.reason);
}

/* ---------------- compact envelope (links & copy codes, D78) ---------------- */

/*
 * Binary layout (all lengths are LEB128 varints):
 *   u8      envelope version (2 = letter schemaVersion 2)
 *   u8      flags: bits0-1 mode (0 plain, 1 spell, 2 riddle), bit2 attachedBook, bit3 bookId is a packed UUID
 *   bookId  16 raw bytes (lowercase canonical UUID) | len + ASCII
 *   varint  bookVersion
 *   riddle: len + UTF-8 question
 *   bit2:   len + UTF-8 JSON of attachedBook
 *   plain:  rest = UTF-8 packed tokens
 *   sealed: varint iterations, 16 B salt, 12 B iv, rest = ciphertext (incl. tag)
 * Serialized as MARK + base64url(bytes) where MARK '~' = DEFLATE-compressed, '.' = raw
 * (whichever is shorter). Neither mark is a base64url character, so legacy
 * links (base64url of DEFLATE'd JSON) are still recognised.
 */
const MARK_DEFLATE = '~';
const MARK_RAW = '.';
const ENVELOPE_VERSION = 2;
const MODES = ['plain', 'spell', 'riddle'] as const;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

class Writer {
  private bytes: number[] = [];
  u8(n: number) {
    this.bytes.push(n & 0xff);
  }
  varint(n: number) {
    let v = n >>> 0;
    while (v >= 0x80) {
      this.bytes.push((v & 0x7f) | 0x80);
      v >>>= 7;
    }
    this.bytes.push(v);
  }
  raw(b: Uint8Array) {
    for (const x of b) this.bytes.push(x);
  }
  str(s: string) {
    const b = utf8Encode(s);
    this.varint(b.length);
    this.raw(b);
  }
  done() {
    return Uint8Array.from(this.bytes);
  }
}

class Reader {
  pos = 0;
  constructor(private b: Uint8Array) {}
  u8(): number | null {
    return this.pos < this.b.length ? this.b[this.pos++] : null;
  }
  varint(): number | null {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      const x = this.u8();
      if (x === null) return null;
      v += (x & 0x7f) * 2 ** (7 * i);
      if (!(x & 0x80)) return v <= 0x7fffffff ? v : null;
    }
    return null;
  }
  take(n: number): Uint8Array | null {
    if (n < 0 || this.pos + n > this.b.length) return null;
    const out = this.b.subarray(this.pos, this.pos + n);
    this.pos += n;
    return out;
  }
  str(max: number): string | null {
    const n = this.varint();
    if (n === null || n > max) return null;
    const b = this.take(n);
    return b ? utf8Decode(b) : null;
  }
  rest(): Uint8Array {
    const out = this.b.subarray(this.pos);
    this.pos = this.b.length;
    return out;
  }
}

const uuidToBytes = (id: string) => Uint8Array.from(id.replace(/-/g, '').match(/../g)!.map((h) => parseInt(h, 16)));
function bytesToUuid(b: Uint8Array): string {
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Compact string for a v2 letter, or null for letters that must use the legacy JSON form. */
function encodeCompact(letter: Letter): string | null {
  const v = validateLetter(letter);
  if (!v.ok || v.value.schemaVersion !== 2) return null;
  const l = v.value;
  const w = new Writer();
  const packedId = UUID_RE.test(l.bookId);
  w.u8(ENVELOPE_VERSION);
  w.u8(MODES.indexOf(l.mode) | (l.attachedBook ? 4 : 0) | (packedId ? 8 : 0));
  if (packedId) w.raw(uuidToBytes(l.bookId));
  else w.str(l.bookId);
  w.varint(l.bookVersion);
  if (l.mode === 'riddle') w.str(l.question ?? '');
  if (l.attachedBook) w.str(JSON.stringify(l.attachedBook));
  if ('packed' in l.payload) {
    w.raw(utf8Encode(l.payload.packed));
  } else if ('ct' in l.payload) {
    w.varint(l.payload.iterations);
    w.raw(base64UrlToBytes(l.payload.salt)!);
    w.raw(base64UrlToBytes(l.payload.iv)!);
    w.raw(base64UrlToBytes(l.payload.ct)!);
  } else {
    return null;
  }
  const raw = w.done();
  const z = deflateSync(raw, { level: 9 });
  return z.length < raw.length ? MARK_DEFLATE + bytesToBase64Url(z) : MARK_RAW + bytesToBase64Url(raw);
}

function decodeCompact(data: string): Result<Letter> {
  const mark = data[0];
  const bytes = base64UrlToBytes(data.slice(1));
  if (!bytes || bytes.length === 0) return invalidFile('compact base64');
  let body = bytes;
  if (mark === MARK_DEFLATE) {
    const inflated = boundedInflate(bytes, LIMITS.inflatedBytes);
    if (!inflated.ok) return inflated;
    body = inflated.value;
  } else if (mark !== MARK_RAW) {
    return invalidFile('compact mark');
  }
  if (body.length > LIMITS.fileBytes) return tooLarge('compact size');
  const r = new Reader(body);
  const ver = r.u8();
  if (ver === null) return invalidFile('compact truncated');
  if (ver !== ENVELOPE_VERSION) return ver > ENVELOPE_VERSION ? unsupported(`envelope=${ver}`) : invalidFile('envelope');
  const flags = r.u8();
  if (flags === null || flags & ~0x0f || (flags & 3) > 2) return invalidFile('compact flags');
  const mode = MODES[flags & 3];
  let bookId: string | null;
  if (flags & 8) {
    const b = r.take(16);
    bookId = b ? bytesToUuid(b) : null;
  } else {
    bookId = r.str(64);
  }
  const bookVersion = r.varint();
  if (bookId === null || bookVersion === null) return invalidFile('compact header');
  const obj: Record<string, unknown> = { format: 'spellletter', schemaVersion: 2, bookId, bookVersion, mode };
  if (mode === 'riddle') {
    const q = r.str(LIMITS.question * 4);
    if (q === null) return invalidFile('compact question');
    obj.question = q;
  }
  if (flags & 4) {
    const a = r.str(LIMITS.fileBytes);
    if (a === null) return invalidFile('compact attachedBook');
    let parsed: unknown;
    try {
      parsed = JSON.parse(a);
    } catch {
      return invalidFile('compact attachedBook json');
    }
    if (exceedsDepth(parsed, MAX_DEPTH) || hasForbiddenKey(parsed)) return invalidFile('compact attachedBook shape');
    obj.attachedBook = parsed;
  }
  if (mode === 'plain') {
    const packed = utf8Decode(r.rest());
    if (packed === null) return invalidFile('compact packed utf8');
    obj.payload = { packed };
  } else {
    const iterations = r.varint();
    const salt = r.take(16);
    const iv = r.take(12);
    const ct = r.rest();
    if (iterations === null || !salt || !iv) return invalidFile('compact sealed header');
    obj.payload = {
      alg: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations,
      salt: bytesToBase64Url(salt),
      iv: bytesToBase64Url(iv),
      ct: bytesToBase64Url(ct),
    };
  }
  const v = validateLetter(obj);
  return v.ok ? ok(v.value) : invalidFile(v.reason);
}

const isCompact = (s: string) => s.startsWith(MARK_DEFLATE) || s.startsWith(MARK_RAW);

/* ---------------- links ---------------- */

export function letterToLink(letter: Letter, baseUrl: string): Result<string> {
  const data = encodeCompact(letter) ?? bytesToBase64Url(deflateSync(utf8Encode(serializeLetter(letter)), { level: 9 }));
  const base = String(baseUrl ?? '').split('#')[0];
  const url = `${base}#/decode?letter=${data}`;
  if (url.length > LIMITS.linkChars)
    return err('LINK_TOO_LONG', '편지가 길어서 링크로 보낼 수 없어요. 파일이나 복사 코드로 보내 주세요.', `length=${url.length}`);
  return ok(url);
}

/** Streaming inflate that stops as soon as output exceeds `limit` bytes. */
export function boundedInflate(input: Uint8Array, limit: number): Result<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  let over = false;
  let done = false;
  const inf = new Inflate((chunk, final) => {
    total += chunk.length;
    if (total > limit) {
      over = true;
      return;
    }
    chunks.push(chunk.slice());
    if (final) done = true;
  });
  try {
    for (let i = 0; i < input.length && !over; i += INFLATE_CHUNK) {
      const end = Math.min(i + INFLATE_CHUNK, input.length);
      inf.push(input.subarray(i, end), end === input.length);
    }
  } catch {
    return invalidFile('inflate');
  }
  if (over) return tooLarge('inflated size');
  if (!done) return invalidFile('truncated stream');
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return ok(out);
}

export function parseLinkParam(param: string): Result<Letter> {
  if (typeof param !== 'string' || param.length === 0) return invalidFile('empty link');
  let data = param.trim();
  if (data.length > LIMITS.fileBytes) return tooLarge('link size');
  if (data.includes('%')) {
    try {
      data = decodeURIComponent(data);
    } catch {
      return invalidFile('link encoding');
    }
  }
  if (isCompact(data)) return decodeCompact(data);
  const bytes = base64UrlToBytes(data);
  if (!bytes || bytes.length === 0) return invalidFile('link base64');
  const inflated = boundedInflate(bytes, LIMITS.inflatedBytes);
  if (!inflated.ok) return inflated;
  const text = utf8Decode(inflated.value);
  if (text === null) return invalidFile('link utf8');
  return parseLetter(text);
}

/* ---------------- copy codes ---------------- */

export function toCopyCode(letter: Letter): string {
  const compact = encodeCompact(letter);
  return compact ? COPY_PREFIX + compact : COPY_PREFIX_V1 + bytesToBase64Url(utf8Encode(serializeLetter(letter)));
}

export function fromCopyCode(code: string): Result<Letter> {
  if (typeof code !== 'string') return invalidFile('not text');
  const c = code.replace(/\s+/g, '');
  if (c.length > Math.ceil((LIMITS.fileBytes * 4) / 3) + COPY_PREFIX.length) return tooLarge('code size');
  if (c.startsWith(COPY_PREFIX)) {
    const rest = c.slice(COPY_PREFIX.length);
    return isCompact(rest) ? decodeCompact(rest) : invalidFile('copy code body');
  }
  if (!c.startsWith(COPY_PREFIX_V1)) {
    return /^SPL\d+\./.test(c) ? unsupported('copy code version') : invalidFile('copy code prefix');
  }
  const bytes = base64UrlToBytes(c.slice(COPY_PREFIX_V1.length));
  if (!bytes || bytes.length === 0) return invalidFile('copy code base64');
  const text = utf8Decode(bytes);
  if (text === null) return invalidFile('copy code utf8');
  return parseLetter(text);
}

export const shareEngine: ShareEngineAPI = {
  serializeBook,
  parseBook,
  serializeLetter,
  parseLetter,
  letterToLink,
  parseLinkParam,
  toCopyCode,
  fromCopyCode,
};
