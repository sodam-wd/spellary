/**
 * Seal Engine (T11): AES-256-GCM sealing with a PBKDF2-SHA256 key, Web Crypto only.
 * Secrets (passwords / riddle answers) are never stored, logged or returned.
 */

import { deflateSync } from 'fflate';
import {
  LETTER_SCHEMA_VERSION,
  LIMITS,
  err,
  ok,
  type AttachedBook,
  type EncryptedPayload,
  type Letter,
  type LetterSchemaVersion,
  type Result,
  type SealEngineAPI,
  type SealInput,
  type SealMode,
  type Snapshot,
  type Token,
} from '../domain/types';
import { packTokens, unpackTokens } from './cipher';
import { boundedInflate } from './share';
import { base64UrlToBytes, bytesToBase64Url, canonicalJson, utf8Decode, utf8Encode } from './util';
import {
  ID_RE,
  MAX_VERSION,
  validateAttachedBook,
  validateEncryptedPayload,
  validateLetter,
  validateQuestion,
  validateTokens,
} from './validate';

const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BITS = 128;
const OPEN_FAILED_MSG = '봉인을 열 수 없어요. 비밀 주문이나 답을 다시 확인해 주세요.';

/** Riddle answers: exact match after trimming outer whitespace (case-sensitive). */
export function normalizeAnswer(answer: string): string {
  return typeof answer === 'string' ? answer.trim() : '';
}

const secretFor = (mode: SealMode, secret: string | undefined): string =>
  mode === 'riddle' ? normalizeAnswer(secret ?? '') : typeof secret === 'string' ? secret : '';

function subtle(): SubtleCrypto | null {
  const c = globalThis.crypto;
  return c && c.subtle && typeof c.getRandomValues === 'function' ? c.subtle : null;
}
const versionMissing = <T>(detail: string) =>
  err<T>('BOOK_VERSION_NOT_FOUND', '편지에 맞는 마법서 버전을 찾을 수 없어요.', detail);
const snapshotMatches = (s: Snapshot | undefined, bookId: string, version: number) =>
  !!s && typeof s === 'object' && s.bookId === bookId && s.version === version && !!s.mapping && typeof s.mapping === 'object';

const noCrypto = <T>() =>
  err<T>('CRYPTO_UNAVAILABLE', '이 브라우저에서는 봉인 마법을 쓸 수 없어요. HTTPS 주소의 최신 브라우저에서 열어 주세요.', 'crypto.subtle missing');

/**
 * Additional authenticated data: fixed-order serialization of the public header.
 * Any change to these fields makes decryption fail.
 */
export function buildAad(h: {
  /** Letter schema version; v1 letters were sealed with 1. Defaults to the current version. */
  schemaVersion?: LetterSchemaVersion;
  mode: SealMode;
  bookId: string;
  bookVersion: number;
  question?: string;
  attachedBook?: AttachedBook;
}): Uint8Array {
  return utf8Encode(
    JSON.stringify([
      'spellary-seal',
      h.schemaVersion ?? LETTER_SCHEMA_VERSION,
      h.mode,
      h.bookId,
      h.bookVersion,
      h.question ?? null,
      h.attachedBook ? canonicalJson(h.attachedBook) : null,
    ]),
  );
}

async function deriveKey(s: SubtleCrypto, secret: string, salt: Uint8Array, iterations: number, usage: KeyUsage) {
  const base = await s.importKey('raw', utf8Encode(secret) as BufferSource, 'PBKDF2', false, ['deriveKey']);
  return s.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage],
  );
}

export interface SealOptions {
  /** PBKDF2 iterations for new seals. Internal/testing only; default LIMITS.pbkdf2Iterations. */
  iterations?: number;
}

export function createSealEngine(options: SealOptions = {}): SealEngineAPI {
  const iterations = options.iterations ?? LIMITS.pbkdf2Iterations;

  async function seal(input: SealInput): Promise<Result<Letter>> {
    try {
      const mode = input?.mode;
      if (mode !== 'plain' && mode !== 'spell' && mode !== 'riddle')
        return err('UNKNOWN', '봉인 방식을 골라 주세요.', 'invalid mode');
      if (typeof input.bookId !== 'string' || !ID_RE.test(input.bookId) || !Number.isInteger(input.bookVersion) || input.bookVersion < 1 || input.bookVersion > MAX_VERSION)
        return err('BOOK_VERSION_NOT_FOUND', '마법서 버전을 확인해 주세요.', 'invalid book reference');
      const tokens = validateTokens(input.tokens);
      if (!tokens.ok) return err('EMPTY_MESSAGE', '봉인할 편지 내용이 없어요.', tokens.reason);
      if (!snapshotMatches(input.snapshot, input.bookId, input.bookVersion)) return versionMissing('seal snapshot mismatch');
      const packed = packTokens(tokens.value, input.snapshot);
      if (!packed.ok) return packed;

      const header: Omit<Letter, 'payload'> = {
        format: 'spellletter',
        schemaVersion: LETTER_SCHEMA_VERSION,
        bookId: input.bookId,
        bookVersion: input.bookVersion,
        mode,
      };
      if (mode === 'riddle') {
        const q = validateQuestion(input.question);
        if (!q.ok) return err('SECRET_REQUIRED', `수수께끼 질문을 ${LIMITS.question}자 안으로 적어 주세요.`, q.reason);
        header.question = q.value;
      }
      if (input.attachedBook !== undefined) {
        const a = validateAttachedBook(input.attachedBook);
        if (!a.ok || a.value.book.id !== input.bookId || a.value.snapshot.version !== input.bookVersion)
          return err('INVALID_FILE', '첨부할 마법서 정보가 올바르지 않아요.', a.ok ? 'attachedBook mismatch' : a.reason);
        header.attachedBook = a.value;
      }

      if (mode === 'plain') return ok({ ...header, payload: { packed: packed.value } });

      const secret = secretFor(mode, input.secret);
      if (!secret)
        return err('SECRET_REQUIRED', mode === 'riddle' ? '수수께끼의 답을 적어 주세요.' : '비밀 주문을 적어 주세요.');
      const s = subtle();
      if (!s) return noCrypto();

      const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
      const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
      const key = await deriveKey(s, secret, salt, iterations, 'encrypt');
      const ct = await s.encrypt(
        { name: 'AES-GCM', iv: iv as BufferSource, tagLength: TAG_BITS, additionalData: buildAad(header) as BufferSource },
        key,
        // v2 body: raw DEFLATE of the UTF-8 packed string, then encrypted (ciphertext does not compress).
        deflateSync(utf8Encode(packed.value), { level: 9 }) as BufferSource,
      );
      const payload: EncryptedPayload = {
        alg: 'AES-256-GCM',
        kdf: 'PBKDF2-SHA256',
        iterations,
        salt: bytesToBase64Url(salt),
        iv: bytesToBase64Url(iv),
        ct: bytesToBase64Url(new Uint8Array(ct)),
      };
      return ok({ ...header, payload });
    } catch (e) {
      return err('UNKNOWN', '봉인 중 문제가 생겼어요. 다시 시도해 주세요.', e instanceof Error ? e.name : 'seal error');
    }
  }

  async function open(letter: Letter, snapshot: Snapshot, secret?: string): Promise<Result<Token[]>> {
    const v = validateLetter(letter);
    if (!v.ok) return err('INVALID_FILE', '편지 데이터가 올바르지 않아요.', v.reason);
    const l = v.value;
    const v2 = l.schemaVersion === 2;
    // v1 letters carry full tokens and do not need the snapshot.
    if (v2 && !snapshotMatches(snapshot, l.bookId, l.bookVersion)) return versionMissing('open snapshot mismatch');
    if (l.mode === 'plain') {
      if ('tokens' in l.payload) return ok(l.payload.tokens);
      if ('packed' in l.payload) return unpackTokens(l.payload.packed, snapshot);
      return err('INVALID_FILE', '편지 데이터가 올바르지 않아요.', 'plain payload');
    }
    const s = secretFor(l.mode, secret);
    if (!s) return err('SECRET_REQUIRED', l.mode === 'riddle' ? '수수께끼의 답을 적어 주세요.' : '비밀 주문을 적어 주세요.');
    const sc = subtle();
    if (!sc) return noCrypto();
    const p = validateEncryptedPayload(l.payload);
    if (!p.ok) return err('OPEN_FAILED', OPEN_FAILED_MSG, 'payload');
    try {
      const salt = base64UrlToBytes(p.value.salt)!;
      const iv = base64UrlToBytes(p.value.iv)!;
      const ct = base64UrlToBytes(p.value.ct)!;
      const key = await deriveKey(sc, s, salt, p.value.iterations, 'decrypt');
      const plain = await sc.decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource, tagLength: TAG_BITS, additionalData: buildAad(l) as BufferSource },
        key,
        ct as BufferSource,
      );
      const inflated = boundedInflate(new Uint8Array(plain), LIMITS.inflatedBytes);
      if (!inflated.ok) return err('OPEN_FAILED', OPEN_FAILED_MSG, `body ${inflated.error.code}`);
      const text = utf8Decode(inflated.value);
      if (text === null) return err('OPEN_FAILED', OPEN_FAILED_MSG, 'decrypted body utf8');
      if (v2) {
        const t = unpackTokens(text, snapshot);
        if (t.ok) return t;
        // Authenticated body that does not match the local glyph table: a book-version problem, not the secret.
        if (t.error.code === 'INVALID_GLYPH' || t.error.code === 'DUPLICATE_GLYPH') return t;
        return err('OPEN_FAILED', OPEN_FAILED_MSG, 'decrypted body invalid');
      }
      const tokens = validateTokens(JSON.parse(text));
      if (!tokens.ok) return err('OPEN_FAILED', OPEN_FAILED_MSG, 'decrypted body invalid');
      return ok(tokens.value);
    } catch {
      // Wrong secret and tampering are indistinguishable on purpose.
      return err('OPEN_FAILED', OPEN_FAILED_MSG, 'decrypt failed');
    }
  }

  return { seal, open, normalizeAnswer };
}

export const sealEngine: SealEngineAPI = createSealEngine();
export const seal = sealEngine.seal;
export const open = sealEngine.open;
