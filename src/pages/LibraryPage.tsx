import { useCallback, useEffect, useId, useState, type ChangeEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CHARS_BY_LANGUAGE, LIMITS, type Book, type Mapping, type Snapshot } from '../domain/types';
import { BookCover as BookCoverArt, OpenBook } from '../art/Grimoire';
import { GlyphView } from '../art/GlyphView';
import BookForm, { type BookFormValue } from '../components/BookForm';
import Dialog, { ConfirmDialog } from '../components/Dialog';
import { describeGlyph } from '../components/GlyphMaker';
import Notice, { LoadingState } from '../components/Notice';
import { LANGUAGE_LABEL } from '../components/labels';
import ui from '../components/ui.module.css';
import { downloadText, readTextFile, safeFileName } from '../store/files';
import { repository, shareEngine } from '../store/services';
import { useUi } from '../store/ui';
import styles from './LibraryPage.module.css';

type Msg = { tone: 'success' | 'error' | 'warning' | 'info'; text: string } | null;

export default function LibraryPage() {
  const { bookId } = useParams();
  const navigate = useNavigate();
  const setActive = useUi((s) => s.setActiveBookId);
  const [books, setBooks] = useState<Book[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileId = useId();

  const refresh = useCallback(async () => {
    const r = await repository.listBooks();
    if (r.ok) {
      setBooks([...r.value].sort((a, b) => b.updatedAt - a.updatedAt));
      setLoadError(null);
    } else {
      setBooks([]);
      setLoadError(r.error.message);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = async (v: BookFormValue) => {
    setBusy(true);
    const r = await repository.createBook(v);
    setBusy(false);
    if (!r.ok) return setMsg({ tone: 'error', text: r.error.message });
    setNewOpen(false);
    setActive(r.value.id);
    navigate(`/atelier/${r.value.id}`);
  };

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const read = await readTextFile(file, LIMITS.fileBytes);
    if (!read.ok) {
      return setMsg({ tone: 'error', text: read.reason === 'too-large' ? '파일이 너무 커요. 1MB 이하의 .spellbook 파일만 가져올 수 있어요.' : '파일을 읽지 못했어요.' });
    }
    const parsed = shareEngine.parseBook(read.text);
    if (!parsed.ok) return setMsg({ tone: 'error', text: parsed.error.message });
    const r = await repository.importBook(parsed.value);
    if (!r.ok) {
      return setMsg({
        tone: r.error.code === 'IMPORT_CONFLICT' ? 'warning' : 'error',
        text:
          r.error.code === 'IMPORT_CONFLICT'
            ? `같은 마법서의 다른 내용이 이미 있어요. 기존 마법서는 그대로 보존했어요. (${r.error.message})`
            : r.error.message,
      });
    }
    const name = parsed.value.book.name;
    const text =
      r.value.status === 'created'
        ? `‘${name}’을(를) 책장에 꽂았어요.`
        : r.value.status === 'reused'
          ? `‘${name}’은(는) 이미 같은 내용으로 책장에 있어요.`
          : `‘${name}’에 버전 ${r.value.addedVersions.join(', ')}을(를) 더했어요.`;
    setMsg({ tone: 'success', text });
    await refresh();
    navigate(`/library/${r.value.bookId}`);
  };

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1 className={ui.spaceTitle}>
          마법서 보관소 <span className={ui.spaceTitleEn}>Grimoire Library</span>
        </h1>
        <div className={ui.row}>
          <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={() => setNewOpen(true)}>
            새 마법서
          </button>
          <input id={fileId} type="file" accept=".spellbook,application/json" className={styles.fileInput} onChange={onImport} />
          <label htmlFor={fileId} className={`${ui.btn} ${styles.fileLabel}`}>
            가져오기 (.spellbook)
          </label>
        </div>
      </div>

      <div aria-live="polite">{msg && <Notice tone={msg.tone}>{msg.text}</Notice>}</div>
      {loadError && (
        <Notice tone="error" live>
          책장을 불러오지 못했어요: {loadError}
        </Notice>
      )}

      <div className={`${styles.layout} ${bookId ? styles.withDetail : ''}`}>
        <section className={styles.shelfWrap} aria-labelledby="shelf-h">
          <h2 id="shelf-h" className={ui.srOnly}>
            책장
          </h2>
          {books === null ? (
            <LoadingState label="책장을 여는 중…" />
          ) : books.length === 0 ? (
            <div className={styles.emptyShelf}>
              <div className={styles.shelf} aria-hidden="true">
                <div className={styles.plank} />
              </div>
              <p>아직 책장이 비어 있어요. ‘새 마법서’로 첫 책을 만들거나, 친구에게 받은 .spellbook 파일을 가져와 보세요.</p>
            </div>
          ) : (
            <Shelf books={books} activeId={bookId} />
          )}
        </section>

        {bookId && books !== null && (
          <BookDetail
            key={bookId}
            bookId={bookId}
            onChanged={refresh}
            onMessage={setMsg}
            onDeleted={async () => {
              await refresh();
              navigate('/library');
            }}
          />
        )}
      </div>

      <Dialog open={newOpen} title="새 마법서" onClose={() => setNewOpen(false)}>
        <BookForm submitLabel="만들고 공방으로" busy={busy} onSubmit={create} onCancel={() => setNewOpen(false)} />
      </Dialog>
    </div>
  );
}

const TILTS = [-2.5, 1.5, 0, -1, 2.5, -0.5, 1];
const HEIGHTS = [100, 92, 96, 88, 100, 94, 90];

function Shelf({ books, activeId }: { books: Book[]; activeId?: string }) {
  // split into rows of up to 5 books
  const rows: Book[][] = [];
  for (let i = 0; i < books.length; i += 5) rows.push(books.slice(i, i + 5));
  return (
    <div className={styles.shelfCase}>
      {rows.map((row, ri) => (
        <div key={ri} className={styles.shelf}>
          <ul className={styles.books} aria-label={`책장 ${ri + 1}번째 칸`}>
            {row.map((b, i) => {
              const n = ri * 5 + i;
              return (
                <li key={b.id} className={styles.bookItem} style={{ ['--tilt' as string]: `${TILTS[n % TILTS.length]}deg`, ['--h' as string]: `${HEIGHTS[n % HEIGHTS.length]}%` }}>
                  <Link
                    to={`/library/${b.id}`}
                    className={`${styles.bookLink} ${activeId === b.id ? styles.bookActive : ''}`}
                    aria-current={activeId === b.id ? 'true' : undefined}
                  >
                    <BookCoverArt cover={b.cover} className={styles.cover} />
                    <span className={styles.bookTitle}>{b.name}</span>
                    <span className={styles.bookVer}>{b.currentVersion > 0 ? `v${b.currentVersion}` : '기록 전'}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className={styles.plank} aria-hidden="true" />
        </div>
      ))}
    </div>
  );
}

function BookDetail({
  bookId,
  onChanged,
  onMessage,
  onDeleted,
}: {
  bookId: string;
  onChanged: () => void;
  onMessage: (m: Msg) => void;
  onDeleted: () => void;
}) {
  const navigate = useNavigate();
  const setActive = useUi((s) => s.setActiveBookId);
  const [book, setBook] = useState<Book | null>(null);
  const [snaps, setSnaps] = useState<Snapshot[]>([]);
  const [viewVersion, setViewVersion] = useState<number | 'draft'>('draft');
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);

  const load = useCallback(async () => {
    const r = await repository.getBook(bookId);
    if (!r.ok) {
      setError(r.error.code === 'BOOK_NOT_FOUND' ? '이 마법서를 찾을 수 없어요.' : r.error.message);
      return;
    }
    setBook(r.value);
    const s = await repository.listSnapshots(bookId);
    const list = s.ok ? [...s.value].sort((a, b) => b.version - a.version) : [];
    setSnaps(list);
    setViewVersion(r.value.currentVersion > 0 ? r.value.currentVersion : 'draft');
  }, [bookId]);

  useEffect(() => {
    load();
  }, [load]);

  if (error)
    return (
      <section className={styles.detail}>
        <Notice tone="error">{error}</Notice>
      </section>
    );
  if (!book)
    return (
      <section className={styles.detail}>
        <LoadingState label="마법서를 펼치는 중…" />
      </section>
    );

  const viewSnap = viewVersion === 'draft' ? null : snaps.find((s) => s.version === viewVersion);
  const mapping: Mapping = viewSnap ? viewSnap.mapping : book.draft;
  const langs = viewSnap ? viewSnap.enabledLanguages : book.enabledLanguages;

  const doExport = async () => {
    const r = await repository.exportBook(bookId);
    if (!r.ok) return onMessage({ tone: 'error', text: r.error.message });
    if (r.value.snapshots.length === 0) {
      onMessage({ tone: 'warning', text: '아직 기록한 버전이 없어요. 공방에서 ‘마법서에 기록하기’를 먼저 해 주세요.' });
      return;
    }
    downloadText(`${safeFileName(book.name)}.spellbook`, shareEngine.serializeBook(r.value));
    onMessage({ tone: 'success', text: '.spellbook 파일로 내보냈어요. 친구에게 전하거나 백업으로 보관하세요.' });
  };

  const doDuplicate = async () => {
    const r = await repository.duplicateBook(bookId);
    if (!r.ok) return onMessage({ tone: 'error', text: r.error.message });
    onMessage({ tone: 'success', text: `‘${r.value.name}’(새 마법서)로 복제했어요.` });
    onChanged();
    navigate(`/library/${r.value.id}`);
  };

  const doDelete = async () => {
    setDelOpen(false);
    const r = await repository.deleteBook(bookId);
    if (!r.ok) return onMessage({ tone: 'error', text: r.error.message });
    onMessage({ tone: 'success', text: `‘${book.name}’을(를) 책장에서 지웠어요.` });
    onDeleted();
  };

  const saveCosmetic = async (v: BookFormValue) => {
    const r = await repository.updateCosmetic(bookId, { name: v.name, cover: v.cover });
    if (!r.ok) return onMessage({ tone: 'error', text: r.error.message });
    setBook(r.value);
    setEditOpen(false);
    onChanged();
    onMessage({ tone: 'success', text: '이름과 표지를 바꿨어요. 암호 버전은 그대로예요.' });
  };

  return (
    <section className={styles.detail} aria-labelledby="detail-h">
      <OpenBook
        cover={book.cover}
        className={styles.openBook}
        left={
          <div className={styles.leftPage}>
            <h2 id="detail-h" className={styles.bookName}>
              {book.name}
            </h2>
            <p className={styles.meta}>
              {book.enabledLanguages.map((l) => LANGUAGE_LABEL[l]).join(' · ')}
              <br />
              {book.currentVersion > 0 ? `최신 버전 ${book.currentVersion}` : '아직 기록한 버전 없음'}
            </p>
            <div className={styles.versionPick}>
              <label htmlFor="ver-pick" className={styles.smallLabel}>
                펼쳐 볼 버전
              </label>
              <select id="ver-pick" className={ui.select} value={String(viewVersion)} onChange={(e) => setViewVersion(e.target.value === 'draft' ? 'draft' : Number(e.target.value))}>
                <option value="draft">작업 중인 초안</option>
                {snaps.map((s) => (
                  <option key={s.version} value={s.version}>
                    버전 {s.version} · {new Date(s.createdAt).toLocaleDateString('ko-KR')}
                  </option>
                ))}
              </select>
            </div>
          </div>
        }
        right={
          <div className={styles.rightPage}>
            {langs.map((l) => (
              <div key={l}>
                <h3 className={styles.langH}>{LANGUAGE_LABEL[l]}</h3>
                <dl className={styles.mapList}>
                  {CHARS_BY_LANGUAGE[l].map((c) => {
                    const g = mapping[c];
                    return (
                      <div key={c} className={styles.mapItem}>
                        <dt>{c}</dt>
                        <dd>{g ? <GlyphView glyph={g} size={22} title={`${c}: ${describeGlyph(g)}`} /> : <span className={styles.mapEmpty}>빈칸</span>}</dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            ))}
          </div>
        }
      />
      <div className={styles.actions}>
        <Link to={`/atelier/${book.id}`} className={`${ui.btn} ${ui.primary}`} onClick={() => setActive(book.id)}>
          공방에서 편집
        </Link>
        <button type="button" className={ui.btn} onClick={() => setEditOpen(true)}>
          이름·표지
        </button>
        <button type="button" className={ui.btn} onClick={doDuplicate}>
          복제
        </button>
        <button type="button" className={ui.btn} onClick={doExport}>
          내보내기
        </button>
        <button type="button" className={`${ui.btn} ${ui.quiet}`} onClick={() => setDelOpen(true)}>
          삭제
        </button>
      </div>

      <Dialog open={editOpen} title="이름과 표지" onClose={() => setEditOpen(false)}>
        <BookForm initial={book} showLanguages={false} submitLabel="저장" onSubmit={saveCosmetic} onCancel={() => setEditOpen(false)} />
      </Dialog>
      <ConfirmDialog
        open={delOpen}
        title={`‘${book.name}’을(를) 지울까요?`}
        message={
          <>
            <p>이 브라우저에서 마법서와 모든 버전이 사라지고 되돌릴 수 없어요.</p>
            <p>이 마법서로 쓴 편지는 마법서 파일이 없으면 더 이상 해독할 수 없어요. 필요하면 먼저 ‘내보내기’로 백업하세요.</p>
          </>
        }
        confirmLabel="삭제"
        danger
        onCancel={() => setDelOpen(false)}
        onConfirm={doDelete}
      />
    </section>
  );
}
