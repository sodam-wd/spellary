/**
 * Cipher Engine (T10): text <-> structured token stream using a book snapshot.
 * Substitution only; this is NOT security (sealing provides that).
 */

import {
  LIMITS,
  err,
  ok,
  type CharId,
  type CipherEngineAPI,
  type EncodeOutput,
  type Glyph,
  type Mapping,
  type Result,
  type Snapshot,
  type Token,
} from '../domain/types';
import { findDuplicates, glyphSignature } from './rune';
import { MAX_PACKED_CHARS, validateTokens } from './validate';
import { ALL_CHARS } from './util';

/* ------------------------------------------------------------------ */
/* Hangul tables (basic-jamo decomposition)                            */
/* ------------------------------------------------------------------ */

const SBASE = 0xac00;
const SLAST = 0xd7a3;
const NJUNG = 21;
const NJONG = 28;

/** Initial consonants in Unicode order, as basic jamo sequences. */
export const CHO: readonly string[] = [
  'ㄱ', 'ㄱㄱ', 'ㄴ', 'ㄷ', 'ㄷㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅂㅂ', 'ㅅ',
  'ㅅㅅ', 'ㅇ', 'ㅈ', 'ㅈㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];
/** Medial vowels: ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ. */
export const JUNG: readonly string[] = [
  'ㅏ', 'ㅏㅣ', 'ㅑ', 'ㅑㅣ', 'ㅓ', 'ㅓㅣ', 'ㅕ', 'ㅕㅣ', 'ㅗ', 'ㅗㅏ', 'ㅗㅏㅣ',
  'ㅗㅣ', 'ㅛ', 'ㅜ', 'ㅜㅓ', 'ㅜㅓㅣ', 'ㅜㅣ', 'ㅠ', 'ㅡ', 'ㅡㅣ', 'ㅣ',
];
/** Final consonants (index 0 = none). */
export const JONG: readonly string[] = [
  '', 'ㄱ', 'ㄱㄱ', 'ㄱㅅ', 'ㄴ', 'ㄴㅈ', 'ㄴㅎ', 'ㄷ', 'ㄹ', 'ㄹㄱ', 'ㄹㅁ', 'ㄹㅂ', 'ㄹㅅ', 'ㄹㅌ',
  'ㄹㅍ', 'ㄹㅎ', 'ㅁ', 'ㅂ', 'ㅂㅅ', 'ㅅ', 'ㅅㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];
/** Compatibility consonants U+3131..U+314E. */
const COMPAT_CONS: readonly string[] = [
  'ㄱ', 'ㄱㄱ', 'ㄱㅅ', 'ㄴ', 'ㄴㅈ', 'ㄴㅎ', 'ㄷ', 'ㄷㄷ', 'ㄹ', 'ㄹㄱ', 'ㄹㅁ', 'ㄹㅂ', 'ㄹㅅ', 'ㄹㅌ', 'ㄹㅍ',
  'ㄹㅎ', 'ㅁ', 'ㅂ', 'ㅂㅂ', 'ㅂㅅ', 'ㅅ', 'ㅅㅅ', 'ㅇ', 'ㅈ', 'ㅈㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];
const COMPAT_FIRST = 0x3131;
const COMPAT_VOWEL_FIRST = 0x314f;
const COMPAT_LAST = 0x3163;
const LEAD_FIRST = 0x1100;
const VOWEL_FIRST = 0x1161;
const TAIL_FIRST = 0x11a8;

type JamoForm = 'compat' | 'lead' | 'vowel' | 'tail';

const split = (seq: string): CharId[] => [...seq] as CharId[];
const indexOfSeq = (table: readonly string[], seq: string) => table.indexOf(seq);

/** Basic-jamo sequence for a standalone/conjoining jamo code point, or null. */
function jamoInfo(cp: number): { form: JamoForm; seq: string } | null {
  if (cp >= COMPAT_FIRST && cp < COMPAT_VOWEL_FIRST) return { form: 'compat', seq: COMPAT_CONS[cp - COMPAT_FIRST] };
  if (cp >= COMPAT_VOWEL_FIRST && cp <= COMPAT_LAST) return { form: 'compat', seq: JUNG[cp - COMPAT_VOWEL_FIRST] };
  if (cp >= LEAD_FIRST && cp < LEAD_FIRST + CHO.length) return { form: 'lead', seq: CHO[cp - LEAD_FIRST] };
  if (cp >= VOWEL_FIRST && cp < VOWEL_FIRST + JUNG.length) return { form: 'vowel', seq: JUNG[cp - VOWEL_FIRST] };
  if (cp >= TAIL_FIRST && cp < TAIL_FIRST + JONG.length - 1) return { form: 'tail', seq: JONG[cp - TAIL_FIRST + 1] };
  return null;
}

/** Inverse of jamoInfo. */
function jamoFromSeq(form: JamoForm, seq: string): string | null {
  let i: number;
  switch (form) {
    case 'compat':
      i = indexOfSeq(COMPAT_CONS, seq);
      if (i >= 0) return String.fromCodePoint(COMPAT_FIRST + i);
      i = indexOfSeq(JUNG, seq);
      return i >= 0 ? String.fromCodePoint(COMPAT_VOWEL_FIRST + i) : null;
    case 'lead':
      i = indexOfSeq(CHO, seq);
      return i >= 0 ? String.fromCodePoint(LEAD_FIRST + i) : null;
    case 'vowel':
      i = indexOfSeq(JUNG, seq);
      return i >= 0 ? String.fromCodePoint(VOWEL_FIRST + i) : null;
    case 'tail':
      i = indexOfSeq(JONG, seq);
      return i >= 1 ? String.fromCodePoint(TAIL_FIRST + i - 1) : null;
  }
}

/** Decompose a modern syllable into basic-jamo sequences (exported for tests). */
export function decomposeSyllable(ch: string): { cho: string; jung: string; jong: string } | null {
  const cp = ch.codePointAt(0) ?? 0;
  if (cp < SBASE || cp > SLAST) return null;
  const s = cp - SBASE;
  return {
    cho: CHO[Math.floor(s / (NJUNG * NJONG))],
    jung: JUNG[Math.floor((s % (NJUNG * NJONG)) / NJONG)],
    jong: JONG[s % NJONG],
  };
}

export function composeSyllable(cho: string, jung: string, jong: string): string | null {
  const l = indexOfSeq(CHO, cho);
  const v = indexOfSeq(JUNG, jung);
  const t = indexOfSeq(JONG, jong);
  if (l < 0 || v < 0 || t < 0) return null;
  return String.fromCodePoint(SBASE + (l * NJUNG + v) * NJONG + t);
}

/* ------------------------------------------------------------------ */
/* Encode                                                              */
/* ------------------------------------------------------------------ */

const isUpper = (c: string) => c >= 'A' && c <= 'Z';
const isLower = (c: string) => c >= 'a' && c <= 'z';
const isDigit = (c: string) => c >= '0' && c <= '9';
/** Letters/numbers of scripts we cannot map (shown to the user as a notice). */
const UNSUPPORTED_RE = /[\p{L}\p{N}]/u;

const cloneGlyph = (g: Glyph): Glyph => JSON.parse(JSON.stringify(g)) as Glyph;

function duplicateError<T>(mapping: Mapping): Result<T> | null {
  const dups = findDuplicates(mapping);
  if (dups.length === 0) return null;
  return err('DUPLICATE_GLYPH', '마법서에 모양이 같은 문자가 있어요.', 'snapshot has duplicate glyphs', dups);
}

export function encode(text: string, snapshot: Snapshot): Result<EncodeOutput> {
  if (typeof text !== 'string' || text.trim().length === 0) return err('EMPTY_MESSAGE', '편지 내용을 적어 주세요.');
  if (text.length > LIMITS.messageUnits)
    return err('MESSAGE_TOO_LONG', `편지는 ${LIMITS.messageUnits.toLocaleString('ko-KR')}자까지 쓸 수 있어요.`, `length=${text.length}`);
  const mapping: Mapping = snapshot?.mapping ?? {};
  const dup = duplicateError<EncodeOutput>(mapping);
  if (dup) return dup;

  const missing = new Set<CharId>();
  const glyphs = (seq: string): Glyph[] =>
    split(seq).map((c) => {
      const g = mapping[c];
      if (!g) {
        missing.add(c);
        return { kind: 'number', digits: '0' } as Glyph; // placeholder; result discarded on error
      }
      return cloneGlyph(g);
    });

  const tokens: Token[] = [];
  const unsupported: string[] = [];
  const pushLit = (v: string) => {
    const last = tokens[tokens.length - 1];
    if (last && last.t === 'lit') last.v += v;
    else tokens.push({ t: 'lit', v });
  };

  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    const syl = decomposeSyllable(ch);
    if (syl) {
      tokens.push({ t: 'syl', cho: glyphs(syl.cho), jung: glyphs(syl.jung), jong: syl.jong ? glyphs(syl.jong) : [] });
      continue;
    }
    const jamo = jamoInfo(cp);
    if (jamo) {
      tokens.push({ t: 'jamo', form: jamo.form, g: glyphs(jamo.seq) });
      continue;
    }
    if (isUpper(ch)) {
      tokens.push({ t: 'g', g: glyphs(ch)[0], upper: true });
      continue;
    }
    if (isLower(ch)) {
      tokens.push({ t: 'g', g: glyphs(ch.toUpperCase())[0] });
      continue;
    }
    if (isDigit(ch)) {
      tokens.push({ t: 'g', g: glyphs(ch)[0] });
      continue;
    }
    if (UNSUPPORTED_RE.test(ch) && !unsupported.includes(ch)) unsupported.push(ch);
    pushLit(ch);
  }

  if (missing.size > 0) {
    const list = ALL_CHARS.filter((c) => missing.has(c));
    return err('MISSING_MAPPING', `마법이 아직 없는 문자가 있어요: ${list.join(' ')}`, `missing=${list.length}`, list);
  }
  return ok({ tokens, unsupported });
}

/* ------------------------------------------------------------------ */
/* Decode                                                              */
/* ------------------------------------------------------------------ */

const unreadable = <T>(detail: string) =>
  err<T>('INVALID_GLYPH', '이 마법서 버전으로 읽을 수 없는 문자가 있어요.', detail);

export function decode(tokens: Token[], snapshot: Snapshot): Result<string> {
  const valid = validateTokens(tokens);
  if (!valid.ok) return err('INVALID_FILE', '편지 데이터가 올바르지 않아요.', valid.reason);
  const mapping: Mapping = snapshot?.mapping ?? {};
  const dup = duplicateError<string>(mapping);
  if (dup) return dup;

  const reverse = new Map<string, CharId>();
  for (const c of ALL_CHARS) {
    const g = mapping[c];
    if (g) reverse.set(glyphSignature(g), c);
  }
  const seqOf = (list: Glyph[]): string | null => {
    let s = '';
    for (const g of list) {
      const c = reverse.get(glyphSignature(g));
      if (!c) return null;
      s += c;
    }
    return s;
  };

  let out = '';
  for (const t of valid.value) {
    switch (t.t) {
      case 'lit':
        out += t.v;
        break;
      case 'g': {
        const c = seqOf([t.g]);
        if (!c) return unreadable('unknown glyph');
        if (isUpper(c)) out += t.upper ? c : c.toLowerCase();
        else if (isDigit(c) && !t.upper) out += c;
        else return unreadable('g token maps to a non-latin/digit char');
        break;
      }
      case 'syl': {
        const cho = seqOf(t.cho);
        const jung = seqOf(t.jung);
        const jong = seqOf(t.jong);
        if (cho === null || jung === null || jong === null) return unreadable('unknown glyph in syllable');
        const s = composeSyllable(cho, jung, jong);
        if (!s) return unreadable('invalid syllable');
        out += s;
        break;
      }
      case 'jamo': {
        const seq = seqOf(t.g);
        if (seq === null) return unreadable('unknown glyph in jamo');
        const j = jamoFromSeq(t.form, seq);
        if (!j) return unreadable('invalid jamo');
        out += j;
        break;
      }
    }
  }
  return ok(out);
}

/* ------------------------------------------------------------------ */
/* Compact transport form (D78, letter schemaVersion 2)                */
/* ------------------------------------------------------------------ */

/*
 * packed = FP FP body
 *   FP      : 2-char fingerprint of the glyph table (detects a different snapshot)
 *   body    : token codes, concatenated
 *
 * The glyph table is the snapshot's distinct glyphs sorted by canonical
 * signature (plain code-unit order), never by CharId, so an index reveals no
 * character. Index i is written as GLYPH_ALPHABET[i] (<= 60 glyphs).
 *
 * Token codes (outside a literal):
 *   G             g token (no case bit)          G = one glyph char
 *   ^G            g token with upper=true
 *   S G..         syl; S in SYL_HEADERS encodes (cho,jung,jong) lengths
 *   C G..         compat jamo with 1..3 glyphs; C in COMPAT_HEADERS
 *   !F G..        lead/vowel/tail jamo; F in JAMO_EXT (form x length)
 *   ' '(space)    lit " "
 *   '...'         lit; inside, ` escapes: `' -> ' and `` -> `
 * No code uses '"' or '\\', so the packed string stays readable in JSON.
 */
export const GLYPH_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz01234567';
const SYL_HEADERS = '.,-_~*+/|@?<>()[]{';
const COMPAT_HEADERS = ':;=';
const JAMO_EXT_FORMS: readonly JamoForm[] = ['lead', 'vowel', 'tail'];
const JAMO_EXT = '012345678';
const UPPER = '^';
const EXT = '!';
const LIT = "'";
const ESC = '`';
const FP_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

interface GlyphTable {
  glyphs: Glyph[];
  index: Map<string, number>;
  fingerprint: string;
}

function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function glyphTable(snapshot: Snapshot): Result<GlyphTable> {
  const mapping: Mapping = snapshot?.mapping ?? {};
  const dup = duplicateError<GlyphTable>(mapping);
  if (dup) return dup;
  const bySig = new Map<string, Glyph>();
  for (const c of ALL_CHARS) {
    const g = mapping[c];
    if (g) bySig.set(glyphSignature(g), g);
  }
  const sigs = [...bySig.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const h = fnv1a(sigs.join('\n'));
  return ok({
    glyphs: sigs.map((s) => bySig.get(s)!),
    index: new Map(sigs.map((s, i) => [s, i])),
    fingerprint: FP_ALPHABET[h & 63] + FP_ALPHABET[(h >>> 6) & 63],
  });
}

const notInBook = <T>(detail: string) => err<T>('MISSING_MAPPING', '이 마법서 버전에 없는 문자 모양이 편지에 있어요.', detail);
const badPacked = <T>(detail: string) => err<T>('INVALID_FILE', '편지 데이터가 올바르지 않아요.', `packed: ${detail}`);

export function packTokens(tokens: Token[], snapshot: Snapshot): Result<string> {
  const valid = validateTokens(tokens);
  if (!valid.ok) return err('INVALID_FILE', '편지 데이터가 올바르지 않아요.', valid.reason);
  const table = glyphTable(snapshot);
  if (!table.ok) return table;
  const { index } = table.value;
  let missing = false;
  const gl = (list: Glyph[]) => {
    let s = '';
    for (const g of list) {
      const i = index.get(glyphSignature(g));
      if (i === undefined) missing = true;
      else s += GLYPH_ALPHABET[i];
    }
    return s;
  };
  let out = table.value.fingerprint;
  for (const t of valid.value) {
    switch (t.t) {
      case 'g':
        out += (t.upper ? UPPER : '') + gl([t.g]);
        break;
      case 'syl':
        out += SYL_HEADERS[(t.cho.length - 1) * 9 + (t.jung.length - 1) * 3 + t.jong.length] + gl(t.cho) + gl(t.jung) + gl(t.jong);
        break;
      case 'jamo':
        out +=
          t.form === 'compat'
            ? COMPAT_HEADERS[t.g.length - 1]
            : EXT + JAMO_EXT[JAMO_EXT_FORMS.indexOf(t.form) * 3 + t.g.length - 1];
        out += gl(t.g);
        break;
      case 'lit':
        out += t.v === ' ' ? ' ' : LIT + t.v.replace(/[`']/g, (c) => ESC + c) + LIT;
        break;
    }
    if (missing) return notInBook('glyph not in snapshot');
  }
  return ok(out);
}

export function unpackTokens(packed: string, snapshot: Snapshot): Result<Token[]> {
  if (typeof packed !== 'string') return badPacked('type');
  if (packed.length < 3 || packed.length > MAX_PACKED_CHARS) return badPacked('length');
  const table = glyphTable(snapshot);
  if (!table.ok) return table;
  const { glyphs, fingerprint } = table.value;
  if (packed.slice(0, 2) !== fingerprint)
    return err('INVALID_GLYPH', '이 마법서 버전으로 읽을 수 없는 문자가 있어요.', 'glyph table fingerprint mismatch');

  let pos = 2;
  let fail = '';
  const readGlyphs = (n: number): Glyph[] => {
    const list: Glyph[] = [];
    for (let k = 0; k < n; k++) {
      const i = pos < packed.length ? GLYPH_ALPHABET.indexOf(packed[pos]) : -1;
      if (i < 0) {
        fail ||= pos < packed.length ? 'glyph char' : 'truncated';
        return list;
      }
      if (i >= glyphs.length) {
        fail ||= 'glyph index range';
        return list;
      }
      list.push(cloneGlyph(glyphs[i]));
      pos++;
    }
    return list;
  };

  const tokens: Token[] = [];
  while (pos < packed.length) {
    if (tokens.length >= LIMITS.messageUnits) return badPacked('token count');
    const c = packed[pos];
    let h: number;
    if (GLYPH_ALPHABET.includes(c)) {
      const [g] = readGlyphs(1);
      if (!fail) tokens.push({ t: 'g', g });
    } else if (c === UPPER) {
      pos++;
      const [g] = readGlyphs(1);
      if (!fail) tokens.push({ t: 'g', g, upper: true });
    } else if ((h = SYL_HEADERS.indexOf(c)) >= 0) {
      pos++;
      const cho = readGlyphs(Math.floor(h / 9) + 1);
      const jung = readGlyphs(Math.floor((h % 9) / 3) + 1);
      const jong = readGlyphs(h % 3);
      if (!fail) tokens.push({ t: 'syl', cho, jung, jong });
    } else if ((h = COMPAT_HEADERS.indexOf(c)) >= 0) {
      pos++;
      const g = readGlyphs(h + 1);
      if (!fail) tokens.push({ t: 'jamo', form: 'compat', g });
    } else if (c === EXT) {
      const f = pos + 1 < packed.length ? JAMO_EXT.indexOf(packed[pos + 1]) : -1;
      if (f < 0) return badPacked('jamo form');
      pos += 2;
      const g = readGlyphs((f % 3) + 1);
      if (!fail) tokens.push({ t: 'jamo', form: JAMO_EXT_FORMS[Math.floor(f / 3)], g });
    } else if (c === ' ') {
      pos++;
      tokens.push({ t: 'lit', v: ' ' });
    } else if (c === LIT) {
      pos++;
      let v = '';
      let closed = false;
      while (pos < packed.length) {
        const d = packed[pos];
        if (d === ESC) {
          const e = packed[pos + 1];
          if (e !== ESC && e !== LIT) return badPacked('escape');
          v += e;
          pos += 2;
        } else if (d === LIT) {
          pos++;
          closed = true;
          break;
        } else {
          v += d;
          pos++;
        }
      }
      if (!closed) return badPacked('unclosed literal');
      if (v.length < 1 || v.length > LIMITS.messageUnits) return badPacked('literal length');
      tokens.push({ t: 'lit', v });
    } else {
      return badPacked('unknown code');
    }
    if (fail) return badPacked(fail);
  }
  const valid = validateTokens(tokens);
  if (!valid.ok) return badPacked(valid.reason);
  return ok(valid.value);
}

export const cipherEngine: CipherEngineAPI = { encode, decode, packTokens, unpackTokens };
