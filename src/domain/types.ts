/**
 * Spellary shared domain contract (T00, leader-owned).
 *
 * Every module imports its data types from here. Teammates must not edit this
 * file; request changes from the leader so all three roles stay in sync.
 */

/* ------------------------------------------------------------------ */
/* Schema & limits                                                     */
/* ------------------------------------------------------------------ */

export const SCHEMA_VERSION = 1 as const;
/**
 * Letter wire format (D78). v2 packs tokens as references into the book
 * snapshot's glyph table (sorted by canonical signature, never by CharId),
 * so links stay short. v1 letters must still be readable.
 */
export const LETTER_SCHEMA_VERSION = 2 as const;
export type LetterSchemaVersion = 1 | 2;

/** Initial safety limits (TECH_SPEC proposals). */
export const LIMITS = {
  /** Max .spellbook / .spellletter file size in bytes. */
  fileBytes: 1024 * 1024,
  /** Max decompressed size in bytes for link payloads. */
  inflatedBytes: 2 * 1024 * 1024,
  /** Max letter length in UTF-16 code units. */
  messageUnits: 10_000,
  /** Max link length (whole URL) before falling back to file/copy. */
  linkChars: 1800,
  /** Book name length. */
  bookName: 40,
  /** Riddle question length. */
  question: 120,
  /** Strokes per rune / nodes per stroke. */
  strokesPerRune: 12,
  nodesPerStroke: 16,
  /** Digits in a number glyph. */
  numberDigits: 4,
  /** Parts in a combo glyph. */
  comboParts: 4,
  /** PBKDF2 iterations (measure on low-end device before changing). */
  pbkdf2Iterations: 600_000,
} as const;

/* ------------------------------------------------------------------ */
/* Characters (60 base characters)                                     */
/* ------------------------------------------------------------------ */

export const KO_CONSONANTS = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'] as const;
export const KO_VOWELS = ['ㅏ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ', 'ㅣ'] as const;
export const EN_LETTERS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
] as const;
export const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export type Language = 'ko' | 'en' | 'num';
export const LANGUAGES: readonly Language[] = ['ko', 'en', 'num'];

/** One of the 60 base characters (compatibility jamo, uppercase A-Z, 0-9). */
export type CharId =
  | (typeof KO_CONSONANTS)[number]
  | (typeof KO_VOWELS)[number]
  | (typeof EN_LETTERS)[number]
  | (typeof DIGITS)[number];

export const CHARS_BY_LANGUAGE: Record<Language, readonly CharId[]> = {
  ko: [...KO_CONSONANTS, ...KO_VOWELS],
  en: EN_LETTERS,
  num: DIGITS,
};

/* ------------------------------------------------------------------ */
/* Glyphs                                                              */
/* ------------------------------------------------------------------ */

/**
 * 9-point magic circle. Nodes 0..7 sit on a ring, clockwise, 0 at the top;
 * node 8 is the centre. Coordinates are normalised to a unit circle
 * (x right, y down). Renderers scale them; engines only use indices.
 */
export type NodeIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export const RUNE_NODE_COUNT = 9;
export const RUNE_CENTER: NodeIndex = 8;
export const RUNE_NODE_POSITIONS: readonly { x: number; y: number }[] = [
  ...Array.from({ length: 8 }, (_, i) => {
    const a = ((-90 + 45 * i) * Math.PI) / 180;
    return { x: Math.round(Math.cos(a) * 1e6) / 1e6, y: Math.round(Math.sin(a) * 1e6) / 1e6 };
  }),
  { x: 0, y: 0 },
];

/**
 * A stroke is an ordered polyline of node indices. A single-node stroke is a dot.
 * Stored as point/line data only; never SVG markup.
 */
export type Stroke = NodeIndex[];

export interface RuneGlyph {
  kind: 'rune';
  strokes: Stroke[];
}

/** Hand-drawn symbol ids (art in src/art/Symbols.tsx, ids fixed here). */
export const SYMBOL_IDS = [
  'moon-crescent', 'moon-full', 'moon-half', 'star-small', 'star-bright', 'star-twin',
  'flower-bud', 'flower-bloom', 'leaf', 'sprout', 'gem-drop', 'gem-cut',
  'heart', 'sun', 'cloud', 'key', 'feather', 'candle',
  'crown', 'shell', 'mushroom', 'potion', 'bell', 'eye',
] as const;
export type SymbolId = (typeof SYMBOL_IDS)[number];

export interface SymbolGlyph {
  kind: 'symbol';
  id: SymbolId;
}

/** Numeric spell: 1..LIMITS.numberDigits digits, drawn as a numeric sigil. */
export interface NumberGlyph {
  kind: 'number';
  digits: string;
}

export type AtomicGlyph = RuneGlyph | SymbolGlyph | NumberGlyph;

/** Ordered composition of 2..LIMITS.comboParts atomic glyphs (no nested combos). */
export interface ComboGlyph {
  kind: 'combo';
  parts: AtomicGlyph[];
}

export type Glyph = AtomicGlyph | ComboGlyph;
export type GlyphKind = Glyph['kind'];

/** Character → glyph. Partial: drafts may be incomplete. */
export type Mapping = Partial<Record<CharId, Glyph>>;

/** Auto-generation families (D39). */
export type GenFamily = 'moonlight' | 'starlight' | 'forest' | 'chaos';
export const GEN_FAMILIES: readonly GenFamily[] = ['moonlight', 'starlight', 'forest', 'chaos'];

export type RuneTransform = 'rotateCw' | 'rotateCcw' | 'flipH' | 'flipV';

/* ------------------------------------------------------------------ */
/* Books                                                               */
/* ------------------------------------------------------------------ */

export type CoverColor = 'violet' | 'blue' | 'green' | 'pink' | 'brown';
export type CoverEmblem = 'moon' | 'star' | 'flower' | 'gem' | 'heart' | 'sun';
export type CoverMetal = 'gold' | 'silver';
export const COVER_COLORS: readonly CoverColor[] = ['violet', 'blue', 'green', 'pink', 'brown'];
export const COVER_EMBLEMS: readonly CoverEmblem[] = ['moon', 'star', 'flower', 'gem', 'heart', 'sun'];
export const COVER_METALS: readonly CoverMetal[] = ['gold', 'silver'];

export interface BookCover {
  color: CoverColor;
  emblem: CoverEmblem;
  metal: CoverMetal;
}

export interface Book {
  schemaVersion: typeof SCHEMA_VERSION;
  /** crypto.randomUUID() */
  id: string;
  name: string;
  cover: BookCover;
  /** Languages in the working draft. */
  enabledLanguages: Language[];
  /** Latest committed snapshot version; 0 = never committed. */
  currentVersion: number;
  /** Working mapping (may be incomplete). */
  draft: Mapping;
  createdAt: number;
  updatedAt: number;
}

/**
 * Immutable committed cipher. Cosmetic edits (name/cover) keep the version;
 * mapping or language changes create version + 1. Duplicating a book gives a new id.
 */
export interface Snapshot {
  bookId: string;
  version: number;
  enabledLanguages: Language[];
  mapping: Mapping;
  createdAt: number;
}

/** .spellbook file body. Carries every snapshot so old letters stay readable. */
export interface SpellbookFile {
  format: 'spellbook';
  schemaVersion: typeof SCHEMA_VERSION;
  book: { id: string; name: string; cover: BookCover };
  snapshots: Snapshot[];
}

/* ------------------------------------------------------------------ */
/* Cipher tokens                                                       */
/* ------------------------------------------------------------------ */

/**
 * Structured token stream. Tokens store glyphs (canonical form), never the
 * original CharId, and the original text is never stored as a separate field.
 *
 * - `g`   : one base character (A-Z keeps a case bit; digits; never Hangul syllables)
 * - `syl` : a modern Hangul syllable; each slot holds the basic-jamo glyph sequence
 *           (e.g. ㄲ → [ㄱ,ㄱ], ㅘ → [ㅗ,ㅏ], ㄳ → [ㄱ,ㅅ]); jong empty when no final
 * - `jamo`: a standalone/decomposed jamo kept in its original Unicode form
 *           (compat U+3131.. or conjoining U+1100.. lead/vowel/tail)
 * - `lit` : anything unmappable kept verbatim (whitespace, punctuation, emoji,
 *           unsupported scripts)
 */
export type Token =
  | { t: 'g'; g: Glyph; upper?: boolean }
  | { t: 'syl'; cho: Glyph[]; jung: Glyph[]; jong: Glyph[] }
  | { t: 'jamo'; form: 'compat' | 'lead' | 'vowel' | 'tail'; g: Glyph[] }
  | { t: 'lit'; v: string };

export interface EncodeOutput {
  tokens: Token[];
  /** Letters in unsupported scripts that were kept as literals (UI shows a notice). */
  unsupported: string[];
}

/* ------------------------------------------------------------------ */
/* Letters                                                             */
/* ------------------------------------------------------------------ */

export type SealMode = 'plain' | 'spell' | 'riddle';

export interface EncryptedPayload {
  alg: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  /** base64url */
  salt: string;
  iv: string;
  ct: string;
}

export interface AttachedBook {
  book: { id: string; name: string; cover: BookCover };
  snapshot: Snapshot;
}

export interface Letter {
  format: 'spellletter';
  /** New letters are always LETTER_SCHEMA_VERSION (2). */
  schemaVersion: LetterSchemaVersion;
  bookId: string;
  bookVersion: number;
  mode: SealMode;
  /** Public riddle question (riddle mode only). */
  question?: string;
  /** Optional attached public dictionary (P1). */
  attachedBook?: AttachedBook;
  /**
   * v2 plain: { packed } (compact glyph-table references);
   * v2 spell/riddle: encrypted packed string;
   * v1 plain: { tokens }; v1 spell/riddle: encrypted token JSON (read-only support).
   */
  payload: { packed: string } | { tokens: Token[] } | EncryptedPayload;
}

/* ------------------------------------------------------------------ */
/* Results & errors                                                    */
/* ------------------------------------------------------------------ */

export type ErrorCode =
  | 'MISSING_MAPPING'
  | 'DUPLICATE_GLYPH'
  | 'INVALID_GLYPH'
  | 'GENERATION_EXHAUSTED'
  | 'MESSAGE_TOO_LONG'
  | 'EMPTY_MESSAGE'
  | 'SECRET_REQUIRED'
  | 'OPEN_FAILED' // wrong secret OR tampered data: same message on purpose
  | 'BOOK_NOT_FOUND'
  | 'BOOK_VERSION_NOT_FOUND'
  | 'IMPORT_CONFLICT'
  | 'INVALID_FILE'
  | 'UNSUPPORTED_SCHEMA'
  | 'TOO_LARGE'
  | 'LINK_TOO_LONG'
  | 'STORAGE_FAILED'
  | 'CRYPTO_UNAVAILABLE'
  | 'UNKNOWN';

export interface AppError {
  code: ErrorCode;
  /** Short Korean message for users. */
  message: string;
  /** Technical detail for debugging; never shown raw, never contains secrets. */
  detail?: string;
  /** Optional structured data (e.g. missing CharIds). */
  data?: unknown;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const err = <T = never>(code: ErrorCode, message: string, detail?: string, data?: unknown): Result<T> => ({
  ok: false,
  error: { code, message, ...(detail !== undefined ? { detail } : {}), ...(data !== undefined ? { data } : {}) },
});

/* ------------------------------------------------------------------ */
/* Module API contract (implemented by rune in src/engines & src/db)   */
/* ------------------------------------------------------------------ */

/** src/engines/rune.ts */
export interface RuneEngineAPI {
  /** Canonical visual signature; equal signatures = visually identical glyphs. */
  glyphSignature(g: Glyph): string;
  validateGlyph(g: unknown): Result<Glyph>;
  transformRune(g: RuneGlyph, op: RuneTransform): RuneGlyph;
  /** CharIds sharing a signature, grouped. */
  findDuplicates(mapping: Mapping): CharId[][];
  missingChars(mapping: Mapping, languages: Language[]): CharId[];
  /**
   * Fill `chars` with unique glyphs of a family. When overwrite=false existing
   * glyphs are kept and avoided. Deterministic for a given seed.
   */
  generateMapping(
    family: GenFamily,
    chars: CharId[],
    existing: Mapping,
    opts: { overwrite: boolean; seed?: number },
  ): Result<Mapping>;
}

/** src/engines/cipher.ts */
export interface CipherEngineAPI {
  encode(text: string, snapshot: Snapshot): Result<EncodeOutput>;
  decode(tokens: Token[], snapshot: Snapshot): Result<string>;
  /** D78: compact transport form; glyphs become indices into the snapshot's signature-sorted glyph table. */
  packTokens(tokens: Token[], snapshot: Snapshot): Result<string>;
  unpackTokens(packed: string, snapshot: Snapshot): Result<Token[]>;
}

/** src/engines/seal.ts */
export interface SealInput {
  tokens: Token[];
  /** Snapshot the tokens were encoded with (needed to pack, D78). */
  snapshot: Snapshot;
  bookId: string;
  bookVersion: number;
  mode: SealMode;
  /** spell: password; riddle: answer. Never stored. */
  secret?: string;
  question?: string;
  attachedBook?: AttachedBook;
}
export interface SealEngineAPI {
  seal(input: SealInput): Promise<Result<Letter>>;
  /** The snapshot for letter.bookId/bookVersion (or the attached one) is required to unpack v2. */
  open(letter: Letter, snapshot: Snapshot, secret?: string): Promise<Result<Token[]>>;
  /** Riddle answers: exact match after trimming outer whitespace (UI explains). */
  normalizeAnswer(answer: string): string;
}

/** src/engines/share.ts */
export interface ShareEngineAPI {
  serializeBook(file: SpellbookFile): string;
  parseBook(text: string): Result<SpellbookFile>;
  serializeLetter(letter: Letter): string;
  parseLetter(text: string): Result<Letter>;
  /** `${base}#/decode?letter=...` or LINK_TOO_LONG. */
  letterToLink(letter: Letter, baseUrl: string): Result<string>;
  parseLinkParam(param: string): Result<Letter>;
  /** "SPL1." + base64url */
  toCopyCode(letter: Letter): string;
  fromCopyCode(code: string): Result<Letter>;
}

/** src/db/repository.ts */
export interface ImportReport {
  bookId: string;
  /** created: new book; reused: identical data already present; merged: new versions added. */
  status: 'created' | 'reused' | 'merged';
  addedVersions: number[];
}
export interface RepositoryAPI {
  listBooks(): Promise<Result<Book[]>>;
  getBook(id: string): Promise<Result<Book>>;
  createBook(input: { name: string; cover: BookCover; enabledLanguages: Language[] }): Promise<Result<Book>>;
  /** name/cover only; version unchanged. */
  updateCosmetic(id: string, patch: { name?: string; cover?: BookCover }): Promise<Result<Book>>;
  /** Autosave working draft; no new version. */
  saveDraft(id: string, draft: Mapping, enabledLanguages: Language[]): Promise<Result<Book>>;
  /** Commit draft as a new immutable snapshot if it differs from the latest. */
  commitVersion(id: string): Promise<Result<Snapshot>>;
  duplicateBook(id: string): Promise<Result<Book>>;
  deleteBook(id: string): Promise<Result<void>>;
  getSnapshot(bookId: string, version: number): Promise<Result<Snapshot>>;
  listSnapshots(bookId: string): Promise<Result<Snapshot[]>>;
  exportBook(id: string): Promise<Result<SpellbookFile>>;
  /** Never overwrites existing differing data: conflicts → IMPORT_CONFLICT. */
  importBook(file: SpellbookFile): Promise<Result<ImportReport>>;
}
