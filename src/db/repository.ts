/**
 * Repository (T11): book CRUD and immutable snapshot versions on IndexedDB.
 * Cosmetic edits keep the version; mapping/language commits create version + 1.
 * Imports never overwrite differing existing data.
 */

import {
  CHARS_BY_LANGUAGE,
  SCHEMA_VERSION,
  err,
  ok,
  type AppError,
  type Book,
  type BookCover,
  type ErrorCode,
  type ImportReport,
  type Language,
  type Mapping,
  type RepositoryAPI,
  type Result,
  type Snapshot,
  type SpellbookFile,
} from '../domain/types';
import { findDuplicates, glyphSignature } from '../engines/rune';
import { ALL_CHARS, cleanLanguages } from '../engines/util';
import { validateBookName, validateCover, validateMapping, validateSpellbook } from '../engines/validate';
import { SpellaryDB } from './database';

/** Domain failure thrown inside a transaction to abort it with a typed error. */
class DomainAbort extends Error {
  constructor(readonly appError: AppError) {
    super(appError.code);
  }
}
const abort = (code: ErrorCode, message: string, detail?: string, data?: unknown): never => {
  const r = err(code, message, detail, data);
  throw new DomainAbort((r as { ok: false; error: AppError }).error);
};

async function guard<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return ok(await fn());
  } catch (e) {
    if (e instanceof DomainAbort) return { ok: false, error: e.appError };
    return err('STORAGE_FAILED', '브라우저 저장소에 저장하지 못했어요. 저장 공간이나 브라우저 설정을 확인해 주세요.', e instanceof Error ? `${e.name}` : 'storage error');
  }
}

const notFound = () => abort('BOOK_NOT_FOUND', '마법서를 찾을 수 없어요.');
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function newId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return abort('CRYPTO_UNAVAILABLE', '이 브라우저에서는 마법서를 만들 수 없어요.', 'randomUUID missing');
}

/** Mapping restricted to the given languages. */
function restrict(mapping: Mapping, languages: Language[]): Mapping {
  const out: Mapping = {};
  for (const l of languages) for (const c of CHARS_BY_LANGUAGE[l]) if (mapping[c]) out[c] = clone(mapping[c]);
  return out;
}

/** Same languages and visually identical glyph for every character. */
export function sameContent(
  a: { enabledLanguages: Language[]; mapping: Mapping },
  b: { enabledLanguages: Language[]; mapping: Mapping },
): boolean {
  const la = cleanLanguages(a.enabledLanguages) ?? [];
  const lb = cleanLanguages(b.enabledLanguages) ?? [];
  if (la.join() !== lb.join()) return false;
  for (const c of ALL_CHARS) {
    const ga = a.mapping[c];
    const gb = b.mapping[c];
    if (!ga !== !gb) return false;
    if (ga && gb && glyphSignature(ga) !== glyphSignature(gb)) return false;
  }
  return true;
}

function checkName(v: unknown): string {
  const n = validateBookName(v);
  return n.ok ? n.value : abort('INVALID_FILE', '마법서 이름은 1~40자로 적어 주세요.', n.reason);
}
function checkCover(v: unknown): BookCover {
  const c = validateCover(v);
  return c.ok ? c.value : abort('INVALID_FILE', '표지 설정이 올바르지 않아요.', c.reason);
}
function checkLanguages(v: unknown): Language[] {
  return cleanLanguages(v) ?? abort('INVALID_FILE', '언어를 하나 이상 골라 주세요.', 'languages');
}

export function createRepository(db: SpellaryDB = new SpellaryDB()): RepositoryAPI {
  const getBookOrFail = async (id: string): Promise<Book> => {
    const b = typeof id === 'string' ? await db.books.get(id) : undefined;
    return b ?? notFound();
  };
  const snapshotsOf = (bookId: string) => db.snapshots.where('bookId').equals(bookId).sortBy('version');

  return {
    listBooks: () =>
      guard(async () => {
        const books = await db.books.toArray();
        return books.sort((a, b) => b.updatedAt - a.updatedAt);
      }),

    getBook: (id) => guard(() => getBookOrFail(id)),

    createBook: (input) =>
      guard(async () => {
        const now = Date.now();
        const book: Book = {
          schemaVersion: SCHEMA_VERSION,
          id: newId(),
          name: checkName(input?.name),
          cover: checkCover(input?.cover),
          enabledLanguages: checkLanguages(input?.enabledLanguages),
          currentVersion: 0,
          draft: {},
          createdAt: now,
          updatedAt: now,
        };
        await db.books.add(book);
        return book;
      }),

    updateCosmetic: (id, patch) =>
      guard(() =>
        db.transaction('rw', db.books, async () => {
          const book = await getBookOrFail(id);
          const next: Book = {
            ...book,
            ...(patch?.name !== undefined ? { name: checkName(patch.name) } : {}),
            ...(patch?.cover !== undefined ? { cover: checkCover(patch.cover) } : {}),
            updatedAt: Date.now(),
          };
          await db.books.put(next);
          return next;
        }),
      ),

    saveDraft: (id, draft, enabledLanguages) =>
      guard(() =>
        db.transaction('rw', db.books, async () => {
          const book = await getBookOrFail(id);
          const m = validateMapping(draft);
          if (!m.ok) abort('INVALID_GLYPH', '마법 문자 모양이 올바르지 않아요.', m.reason);
          const next: Book = {
            ...book,
            draft: (m as { ok: true; value: Mapping }).value,
            enabledLanguages: checkLanguages(enabledLanguages),
            updatedAt: Date.now(),
          };
          await db.books.put(next);
          return next;
        }),
      ),

    commitVersion: (id) =>
      guard(() =>
        db.transaction('rw', db.books, db.snapshots, async () => {
          const book = await getBookOrFail(id);
          const mapping = restrict(book.draft, book.enabledLanguages);
          if (Object.keys(mapping).length === 0)
            abort('MISSING_MAPPING', '먼저 문자에 마법을 하나 이상 걸어 주세요.', 'empty draft');
          const dups = findDuplicates(mapping);
          if (dups.length > 0) abort('DUPLICATE_GLYPH', '모양이 같은 문자가 있어요. 먼저 고쳐 주세요.', 'duplicates', dups);
          const candidate = { enabledLanguages: book.enabledLanguages, mapping };
          if (book.currentVersion > 0) {
            const latest = await db.snapshots.get([book.id, book.currentVersion]);
            if (latest && sameContent(latest, candidate)) return latest;
          }
          const now = Date.now();
          const snap: Snapshot = {
            bookId: book.id,
            version: book.currentVersion + 1,
            enabledLanguages: book.enabledLanguages.slice(),
            mapping,
            createdAt: now,
          };
          await db.snapshots.add(snap);
          await db.books.put({ ...book, currentVersion: snap.version, updatedAt: now });
          return snap;
        }),
      ),

    duplicateBook: (id) =>
      guard(() =>
        db.transaction('rw', db.books, db.snapshots, async () => {
          const src = await getBookOrFail(id);
          const now = Date.now();
          const copyId = newId();
          const latest = src.currentVersion > 0 ? await db.snapshots.get([src.id, src.currentVersion]) : undefined;
          const suffix = ' 사본';
          const book: Book = {
            ...clone(src),
            id: copyId,
            name: src.name.slice(0, 40 - suffix.length) + suffix,
            currentVersion: latest ? 1 : 0,
            createdAt: now,
            updatedAt: now,
          };
          await db.books.add(book);
          if (latest) {
            await db.snapshots.add({ ...clone(latest), bookId: copyId, version: 1, createdAt: now });
          }
          return book;
        }),
      ),

    deleteBook: (id) =>
      guard(() =>
        db.transaction('rw', db.books, db.snapshots, async () => {
          await getBookOrFail(id);
          await db.snapshots.where('bookId').equals(id).delete();
          await db.books.delete(id);
        }),
      ),

    getSnapshot: (bookId, version) =>
      guard(async () => {
        const snap =
          typeof bookId === 'string' && Number.isInteger(version) ? await db.snapshots.get([bookId, version]) : undefined;
        if (snap) return snap;
        await getBookOrFail(bookId);
        return abort('BOOK_VERSION_NOT_FOUND', `이 마법서의 ${version}번째 버전이 없어요. 보낸 사람에게 마법서 파일을 받아 주세요.`);
      }),

    listSnapshots: (bookId) =>
      guard(async () => {
        await getBookOrFail(bookId);
        return snapshotsOf(bookId);
      }),

    exportBook: (id) =>
      guard(async () => {
        const book = await getBookOrFail(id);
        const snapshots = await snapshotsOf(id);
        if (snapshots.length === 0)
          abort('BOOK_VERSION_NOT_FOUND', '아직 저장된 버전이 없어요. 먼저 마법서를 저장해 주세요.', 'no snapshots');
        const file: SpellbookFile = {
          format: 'spellbook',
          schemaVersion: SCHEMA_VERSION,
          book: { id: book.id, name: book.name, cover: clone(book.cover) },
          snapshots,
        };
        return file;
      }),

    importBook: (file) =>
      guard(async () => {
        const v = validateSpellbook(file);
        if (!v.ok) abort('INVALID_FILE', '마법서 파일이 올바르지 않아요.', v.reason);
        const f = (v as { ok: true; value: SpellbookFile }).value;
        return db.transaction('rw', db.books, db.snapshots, async (): Promise<ImportReport> => {
          const now = Date.now();
          const latestImported = f.snapshots[f.snapshots.length - 1];
          const existing = await db.books.get(f.book.id);
          if (!existing) {
            await db.books.add({
              schemaVersion: SCHEMA_VERSION,
              id: f.book.id,
              name: f.book.name,
              cover: f.book.cover,
              enabledLanguages: latestImported.enabledLanguages.slice(),
              currentVersion: latestImported.version,
              draft: clone(latestImported.mapping),
              createdAt: now,
              updatedAt: now,
            });
            await db.snapshots.bulkAdd(f.snapshots);
            return { bookId: f.book.id, status: 'created', addedVersions: f.snapshots.map((s) => s.version) };
          }
          const local = new Map((await snapshotsOf(existing.id)).map((s) => [s.version, s]));
          const conflicts: number[] = [];
          const toAdd: Snapshot[] = [];
          for (const s of f.snapshots) {
            const e = local.get(s.version);
            if (!e) toAdd.push(s);
            else if (!sameContent(e, s)) conflicts.push(s.version);
          }
          if (conflicts.length > 0)
            abort('IMPORT_CONFLICT', '같은 버전인데 내용이 다른 마법서가 이미 있어요. 기존 마법서는 그대로 두었어요.', 'version conflict', { versions: conflicts });
          if (toAdd.length === 0) return { bookId: existing.id, status: 'reused', addedVersions: [] };
          await db.snapshots.bulkAdd(toAdd);
          const maxAdded = Math.max(...toAdd.map((s) => s.version));
          let next: Book = { ...existing, updatedAt: now };
          if (maxAdded > existing.currentVersion) {
            const oldLatest = local.get(existing.currentVersion);
            const draftUntouched =
              existing.currentVersion === 0 ||
              (oldLatest !== undefined &&
                sameContent(oldLatest, { enabledLanguages: existing.enabledLanguages, mapping: restrict(existing.draft, existing.enabledLanguages) }));
            const newest = toAdd.find((s) => s.version === maxAdded)!;
            next = {
              ...next,
              currentVersion: maxAdded,
              ...(draftUntouched ? { draft: clone(newest.mapping), enabledLanguages: newest.enabledLanguages.slice() } : {}),
            };
          }
          await db.books.put(next);
          return { bookId: existing.id, status: 'merged', addedVersions: toAdd.map((s) => s.version) };
        });
      }),
  };
}

/** App-wide repository on the 'spellary' IndexedDB database. */
export const repository: RepositoryAPI = createRepository();

export const {
  listBooks,
  getBook,
  createBook,
  updateCosmetic,
  saveDraft,
  commitVersion,
  duplicateBook,
  deleteBook,
  getSnapshot,
  listSnapshots,
  exportBook,
  importBook,
} = repository;
