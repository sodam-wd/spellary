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
import { validateLetter, validateSpellbook } from './validate';

export const COPY_PREFIX = 'SPL1.';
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
  if (data.schemaVersion !== SCHEMA_VERSION) {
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

/* ---------------- links ---------------- */

export function letterToLink(letter: Letter, baseUrl: string): Result<string> {
  const json = serializeLetter(letter);
  const data = bytesToBase64Url(deflateSync(utf8Encode(json), { level: 9 }));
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
  return COPY_PREFIX + bytesToBase64Url(utf8Encode(serializeLetter(letter)));
}

export function fromCopyCode(code: string): Result<Letter> {
  if (typeof code !== 'string') return invalidFile('not text');
  const c = code.replace(/\s+/g, '');
  if (c.length > Math.ceil((LIMITS.fileBytes * 4) / 3) + COPY_PREFIX.length) return tooLarge('code size');
  if (!c.startsWith(COPY_PREFIX)) {
    return /^SPL\d+\./.test(c) ? unsupported('copy code version') : invalidFile('copy code prefix');
  }
  const bytes = base64UrlToBytes(c.slice(COPY_PREFIX.length));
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
