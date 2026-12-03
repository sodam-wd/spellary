import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CHARS_BY_LANGUAGE,
  GEN_FAMILIES,
  LANGUAGES,
  type Book,
  type CharId,
  type GenFamily,
  type Glyph,
  type Language,
  type Mapping,
} from '../domain/types';
import { GlyphView } from '../art/GlyphView';
import { BookCover as BookCoverArt, OpenBook } from '../art/Grimoire';
import BookForm, { type BookFormValue } from '../components/BookForm';
import Dialog, { ConfirmDialog } from '../components/Dialog';
import GlyphMaker, { describeGlyph } from '../components/GlyphMaker';
import Notice, { LoadingState } from '../components/Notice';
import { FAMILY_DESC, FAMILY_LABEL, LANGUAGE_LABEL } from '../components/labels';
import ui from '../components/ui.module.css';
import { repository, runeEngine } from '../store/services';
import { useUi, type AtelierPane } from '../store/ui';
import styles from './AtelierPage.module.css';

type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'failed';

export default function AtelierPage() {
  const { bookId } = useParams();
  return bookId ? <Workbench key={bookId} bookId={bookId} /> : <AtelierStart />;
}

/* ------------------------------------------------------------------ */
/* No book chosen: pick one or create                                  */
/* ------------------------------------------------------------------ */

function AtelierStart() {
  const navigate = useNavigate();
  const setActive = useUi((s) => s.setActiveBookId);
  const [books, setBooks] = useState<Book[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    repository.listBooks().then((r) => {
      if (!alive) return;
      if (r.ok) setBooks(r.value);
      else {
        setBooks([]);
        setError(r.error.message);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const create = async (v: BookFormValue) => {
    setBusy(true);
    const r = await repository.createBook(v);
    setBusy(false);
    if (!r.ok) return setError(r.error.message);
    setActive(r.value.id);
    navigate(`/atelier/${r.value.id}`);
  };

  return (
    <div className={styles.start}>
      <h1 className={ui.spaceTitle}>
        룬 공방 <span className={ui.spaceTitleEn}>Rune Atelier</span>
      </h1>
      <p className={styles.lead}>새 마법서를 펼치거나, 만들던 마법서를 이어서 써요.</p>
      {error && (
        <Notice tone="error" live>
          {error}
        </Notice>
      )}
      <div className={styles.startGrid}>
        <section className={styles.startCard} aria-labelledby="new-book-h">
          <h2 id="new-book-h" className={styles.h2}>
            새 마법서
          </h2>
          <BookForm submitLabel="마법서 만들기" busy={busy} onSubmit={create} />
        </section>
        <section className={styles.startCard} aria-labelledby="cont-book-h">
          <h2 id="cont-book-h" className={styles.h2}>
            이어서 만들기
          </h2>
          {books === null ? (
            <LoadingState />
          ) : books.length === 0 ? (
            <p className={styles.muted}>아직 책장에 마법서가 없어요. 왼쪽에서 첫 마법서를 만들어 보세요.</p>
          ) : (
            <ul className={styles.bookPick}>
              {books.map((b) => (
                <li key={b.id}>
                  <Link to={`/atelier/${b.id}`} className={styles.bookPickLink} onClick={() => setActive(b.id)}>
                    <BookCoverArt cover={b.cover} className={styles.bookPickCover} />
                    <span>
                      <strong>{b.name}</strong>
                      <small>{b.currentVersion > 0 ? `버전 ${b.currentVersion}` : '아직 기록 전'}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Workbench                                                           */
/* ------------------------------------------------------------------ */

function Workbench({ bookId }: { bookId: string }) {
  const [book, setBook] = useState<Book | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Mapping>({});
  const [langs, setLangs] = useState<Language[]>([]);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [commitMsg, setCommitMsg] = useState<{ tone: 'success' | 'error' | 'warning'; text: string } | null>(null);
  const [committing, setCommitting] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const lang = useUi((s) => s.atelierLanguage);
  const setLang = useUi((s) => s.setAtelierLanguage);
  const selected = useUi((s) => s.selectedChar);
  const setSelected = useUi((s) => s.setSelectedChar);
  const pane = useUi((s) => s.atelierPane);
  const setPane = useUi((s) => s.setAtelierPane);
  const setActive = useUi((s) => s.setActiveBookId);
  const announce = useUi((s) => s.announce);

  const loaded = useRef(false);

  useEffect(() => {
    let alive = true;
    repository.getBook(bookId).then((r) => {
      if (!alive) return;
      if (!r.ok) {
        setLoadError(r.error.code === 'BOOK_NOT_FOUND' ? '이 마법서를 찾을 수 없어요. 삭제되었거나 다른 브라우저에 있을 수 있어요.' : r.error.message);
        return;
      }
      const b = r.value;
      setBook(b);
      setDraft(b.draft);
      setLangs(b.enabledLanguages);
      setActive(b.id);
      const firstLang = b.enabledLanguages.includes(useUi.getState().atelierLanguage) ? useUi.getState().atelierLanguage : b.enabledLanguages[0] ?? 'ko';
      setLang(firstLang);
      const sel = useUi.getState().selectedChar;
      if (!sel || !CHARS_BY_LANGUAGE[firstLang].includes(sel)) setSelected(CHARS_BY_LANGUAGE[firstLang][0]);
      loaded.current = true;
    });
    return () => {
      alive = false;
    };
  }, [bookId, setActive, setLang, setSelected]);

  /* autosave draft */
  useEffect(() => {
    if (!loaded.current || saveState !== 'dirty') return;
    const t = window.setTimeout(async () => {
      setSaveState('saving');
      const r = await repository.saveDraft(bookId, draft, langs);
      if (r.ok) {
        setBook(r.value);
        setSaveState('saved');
        setSaveError(null);
      } else {
        setSaveState('failed');
        setSaveError(r.error.message);
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [draft, langs, saveState, bookId]);

  /* flush a pending autosave when leaving the workbench or the page */
  const pending = useRef<{ draft: Mapping; langs: Language[]; dirty: boolean }>({ draft: {}, langs: [], dirty: false });
  pending.current = { draft, langs, dirty: saveState === 'dirty' };
  useEffect(() => {
    const flush = () => {
      if (pending.current.dirty) {
        pending.current.dirty = false;
        void repository.saveDraft(bookId, pending.current.draft, pending.current.langs);
      }
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [bookId]);

  const markDirty = () => {
    setSaveState('dirty');
    setCommitMsg(null);
  };

  const dupGroups = useMemo(() => runeEngine.findDuplicates(draft), [draft]);
  const dupOf = useMemo(() => {
    const m = new Map<CharId, CharId[]>();
    dupGroups.forEach((g) => g.forEach((c) => m.set(c, g.filter((x) => x !== c))));
    return m;
  }, [dupGroups]);
  const missing = useMemo(() => runeEngine.missingChars(draft, langs), [draft, langs]);
  const totalChars = useMemo(() => langs.reduce((n, l) => n + CHARS_BY_LANGUAGE[l].length, 0), [langs]);

  const recordGlyph = useCallback(
    (char: CharId, g: Glyph): string | null => {
      const sig = runeEngine.glyphSignature(g);
      for (const [c, other] of Object.entries(draft) as [CharId, Glyph][]) {
        if (c !== char && other && runeEngine.glyphSignature(other) === sig) {
          return `‘${c}’와 모양이 같아요. 다른 모양으로 바꿔 주세요.`;
        }
      }
      setDraft((d) => ({ ...d, [char]: g }));
      markDirty();
      announce(`${char} 기록됨`);
      return null;
    },
    [draft, announce],
  );

  const removeGlyph = (char: CharId) => {
    setDraft((d) => {
      const n = { ...d };
      delete n[char];
      return n;
    });
    markDirty();
  };

  const nextEmpty = () => {
    const list = CHARS_BY_LANGUAGE[lang];
    const start = selected ? list.indexOf(selected) : -1;
    for (let i = 1; i <= list.length; i++) {
      const c = list[(start + i) % list.length];
      if (!draft[c]) return setSelected(c);
    }
  };

  const commit = async () => {
    if (dupGroups.length) {
      setCommitMsg({ tone: 'error', text: `모양이 겹치는 문자가 있어 기록할 수 없어요: ${dupGroups.map((g) => g.join('·')).join(', ')}` });
      return;
    }
    setCommitting(true);
    const s = await repository.saveDraft(bookId, draft, langs);
    if (!s.ok) {
      setCommitting(false);
      setSaveState('failed');
      setSaveError(s.error.message);
      return;
    }
    const r = await repository.commitVersion(bookId);
    setCommitting(false);
    if (!r.ok) {
      setCommitMsg({ tone: 'error', text: r.error.message });
      return;
    }
    const b = await repository.getBook(bookId);
    if (b.ok) setBook(b.value);
    setSaveState('saved');
    const sameVersion = book && r.value.version === book.currentVersion;
    setCommitMsg({
      tone: missing.length ? 'warning' : 'success',
      text: `${sameVersion ? '바뀐 내용이 없어 ' : ''}버전 ${r.value.version}으로 마법서에 기록했어요.${missing.length ? ` 아직 비어 있는 문자 ${missing.length}개가 있어 그 문자는 편지에 쓸 수 없어요.` : ''}`,
    });
  };

  const saveSettings = async (v: BookFormValue) => {
    if (!book) return;
    const r = await repository.updateCosmetic(bookId, { name: v.name, cover: v.cover });
    if (!r.ok) {
      setSaveError(r.error.message);
      setSaveState('failed');
      return;
    }
    setBook(r.value);
    const langChanged = v.enabledLanguages.join() !== langs.join();
    if (langChanged) {
      setLangs(v.enabledLanguages);
      if (!v.enabledLanguages.includes(lang)) {
        setLang(v.enabledLanguages[0]);
        setSelected(CHARS_BY_LANGUAGE[v.enabledLanguages[0]][0]);
      }
      markDirty();
    }
    setSettingsOpen(false);
  };

  if (loadError) {
    return (
      <div className={styles.start}>
        <Notice tone="error" live>
          {loadError}
        </Notice>
        <p>
          <Link to="/library" className={`${ui.btn}`}>
            마법서 보관소로 가기
          </Link>
        </p>
      </div>
    );
  }
  if (!book) return <div className={styles.start}><LoadingState label="마법서를 펼치는 중…" /></div>;

  const visibleLangs = LANGUAGES.filter((l) => langs.includes(l));
  const chars = CHARS_BY_LANGUAGE[lang] ?? [];
  const filledInLang = chars.filter((c) => draft[c]).length;
  const filledTotal = totalChars - missing.length;

  const panes: { id: AtelierPane; label: string }[] = [
    { id: 'chars', label: '문자' },
    { id: 'make', label: '제작' },
    { id: 'book', label: '마법서' },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.topbar}>
        <h1 className={ui.spaceTitle}>
          룬 공방 <span className={ui.spaceTitleEn}>Rune Atelier</span>
        </h1>
        <div className={styles.bookMeta}>
          <BookCoverArt cover={book.cover} className={styles.metaCover} />
          <div>
            <strong className={styles.bookName}>{book.name}</strong>
            <span className={styles.version}>{book.currentVersion > 0 ? `기록된 버전 ${book.currentVersion}` : '아직 기록 전'}</span>
          </div>
          <button type="button" className={`${ui.btn} ${ui.small} ${ui.quiet}`} onClick={() => setSettingsOpen(true)}>
            책 정보
          </button>
        </div>
        <SaveIndicator state={saveState} error={saveError} />
      </div>

      <div className={styles.paneTabs} role="group" aria-label="공방 화면 전환">
        {panes.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={pane === p.id}
            className={`${styles.paneTab} ${pane === p.id ? styles.paneTabOn : ''}`}
            onClick={() => setPane(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className={styles.columns}>
        {/* Left: characters */}
        <section className={`${styles.col} ${styles.colChars} ${pane === 'chars' ? styles.paneOn : ''}`} aria-labelledby="chars-h">
          <h2 id="chars-h" className={styles.h2}>
            문자 목록
          </h2>
          <div className={styles.langTabs} role="group" aria-label="언어">
            {visibleLangs.map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} className={`${styles.langTab} ${lang === l ? styles.langOn : ''}`} onClick={() => setLang(l)}>
                {LANGUAGE_LABEL[l]}
              </button>
            ))}
          </div>
          <div className={styles.progress}>
            <label htmlFor="atelier-progress">
              {LANGUAGE_LABEL[lang]} {filledInLang}/{chars.length} · 전체 {filledTotal}/{totalChars}
            </label>
            <progress id="atelier-progress" max={totalChars || 1} value={filledTotal} />
          </div>
          <ul className={styles.charGrid} aria-label={`${LANGUAGE_LABEL[lang]} 문자`}>
            {chars.map((c) => {
              const g = draft[c];
              const dup = dupOf.get(c);
              const state = dup ? `중복: ${dup.join(', ')}와 같은 모양` : g ? describeGlyph(g) : '비어 있음';
              return (
                <li key={c}>
                  <button
                    type="button"
                    className={`${styles.charBtn} ${selected === c ? styles.charOn : ''} ${dup ? styles.charDup : ''} ${!g ? styles.charEmpty : ''}`}
                    aria-pressed={selected === c}
                    aria-label={`${c}, ${state}`}
                    onClick={() => {
                      setSelected(c);
                      setPane('make');
                    }}
                  >
                    <span className={styles.charLetter}>{c}</span>
                    <span className={styles.charGlyph}>{g ? <GlyphView glyph={g} size={26} /> : <span className={styles.emptyMark} aria-hidden="true">·</span>}</span>
                    {dup && <span className={styles.flag}>중복</span>}
                    {!g && <span className={styles.flagEmpty}>빈칸</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <AutoGenerate draft={draft} langs={langs} lang={lang} onApply={(m) => { setDraft(m); markDirty(); announce('자동 생성한 문자를 담았어요'); }} />
        </section>

        {/* Centre: maker */}
        <section className={`${styles.col} ${styles.colMake} ${pane === 'make' ? styles.paneOn : ''}`} aria-label="문자 제작">
          {selected && chars.includes(selected) ? (
            <>
              <GlyphMaker
                key={selected}
                char={selected}
                glyph={draft[selected]}
                onRecord={(g) => recordGlyph(selected, g)}
                onRemove={() => removeGlyph(selected)}
              />
              <div className={ui.row}>
                <button type="button" className={`${ui.btn} ${ui.small} ${ui.quiet}`} onClick={nextEmpty} disabled={missing.length === 0}>
                  다음 빈 문자로
                </button>
              </div>
            </>
          ) : (
            <p className={styles.muted}>왼쪽 문자 목록에서 만들 문자를 골라 주세요.</p>
          )}
        </section>

        {/* Right: open grimoire preview */}
        <section className={`${styles.col} ${styles.colBook} ${pane === 'book' ? styles.paneOn : ''}`} aria-labelledby="book-h">
          <h2 id="book-h" className={styles.h2}>
            펼친 마법서
          </h2>
          <OpenBook cover={book.cover} className={styles.openBook}>
            <dl className={styles.mapList}>
              {chars.map((c) => (
                <div key={c} className={styles.mapItem}>
                  <dt>{c}</dt>
                  <dd>{draft[c] ? <GlyphView glyph={draft[c]!} size={24} title={`${c}: ${describeGlyph(draft[c]!)}`} /> : <span className={styles.mapEmpty}>빈칸</span>}</dd>
                </div>
              ))}
            </dl>
          </OpenBook>
          <div className={styles.checks}>
            {missing.length > 0 ? (
              <Notice tone="warning">
                비어 있는 문자 {missing.length}개: {missing.slice(0, 16).join(' ')}
                {missing.length > 16 ? ' …' : ''}
              </Notice>
            ) : (
              <Notice tone="success">모든 문자가 채워졌어요.</Notice>
            )}
            {dupGroups.length > 0 && <Notice tone="error">모양이 겹치는 문자: {dupGroups.map((g) => g.join('·')).join(', ')}</Notice>}
          </div>
          <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={commit} disabled={committing}>
            {committing ? '기록하는 중…' : '마법서에 기록하기 (새 버전)'}
          </button>
          <p className={ui.hint}>작업 중인 내용은 자동으로 임시 저장돼요. 편지에는 기록한 버전만 쓸 수 있어요.</p>
          <div aria-live="polite">{commitMsg && <Notice tone={commitMsg.tone}>{commitMsg.text}</Notice>}</div>
          <Link to="/post" className={`${ui.btn} ${ui.quiet}`}>
            달빛 우체국에서 편지 쓰기
          </Link>
        </section>
      </div>

      <Dialog open={settingsOpen} title="책 정보" onClose={() => setSettingsOpen(false)}>
        <p className={ui.hint}>이름과 표지는 버전을 바꾸지 않아요. 언어를 바꾸면 다음 기록 때 새 버전이 돼요.</p>
        <BookForm
          initial={{ name: book.name, cover: book.cover, enabledLanguages: langs }}
          submitLabel="저장"
          onSubmit={saveSettings}
          onCancel={() => setSettingsOpen(false)}
        />
      </Dialog>
    </div>
  );
}

function SaveIndicator({ state, error }: { state: SaveState; error: string | null }) {
  const text =
    state === 'saving' ? '임시 저장 중…' : state === 'saved' ? '임시 저장됨' : state === 'dirty' ? '바뀐 내용 있음' : state === 'failed' ? `저장 실패: ${error ?? ''}` : '';
  if (state === 'failed') {
    return (
      <Notice tone="error" live className={styles.save}>
        {text} 브라우저 저장 공간이 부족하거나 사생활 보호 모드일 수 있어요. 마법서 보관소에서 파일로 내보내 백업해 주세요.
      </Notice>
    );
  }
  return (
    <p className={styles.saveText} role="status">
      {text}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* Auto generation                                                     */
/* ------------------------------------------------------------------ */

function AutoGenerate({
  draft,
  langs,
  lang,
  onApply,
}: {
  draft: Mapping;
  langs: Language[];
  lang: Language;
  onApply: (m: Mapping) => void;
}) {
  const [family, setFamily] = useState<GenFamily>('moonlight');
  const [scope, setScope] = useState<'lang' | 'all'>('lang');
  const [overwrite, setOverwrite] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  const targetChars = (scope === 'lang' ? [lang] : langs).flatMap((l) => [...CHARS_BY_LANGUAGE[l]]);
  const existingCount = targetChars.filter((c) => draft[c]).length;

  const run = () => {
    const r = runeEngine.generateMapping(family, targetChars, draft, { overwrite, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 });
    if (!r.ok) {
      setMsg({ tone: 'error', text: r.error.message });
      return;
    }
    onApply({ ...draft, ...r.value });
    setMsg({ tone: 'success', text: `${FAMILY_LABEL[family]} 계열로 문자를 채웠어요.` });
  };

  return (
    <details className={styles.auto}>
      <summary className={styles.autoSummary}>자동 생성</summary>
      <div className={styles.autoBody}>
        <fieldset className={ui.choices}>
          <legend>계열</legend>
          {GEN_FAMILIES.map((f) => (
            <label key={f} className={ui.choice} title={FAMILY_DESC[f]}>
              <input type="radio" name="gen-family" checked={family === f} onChange={() => setFamily(f)} />
              <span>{FAMILY_LABEL[f]}</span>
            </label>
          ))}
        </fieldset>
        <p className={ui.hint}>{FAMILY_DESC[family]}</p>
        <fieldset className={ui.choices}>
          <legend>범위</legend>
          <label className={ui.choice}>
            <input type="radio" name="gen-scope" checked={scope === 'lang'} onChange={() => setScope('lang')} />
            <span>{LANGUAGE_LABEL[lang]}만</span>
          </label>
          <label className={ui.choice}>
            <input type="radio" name="gen-scope" checked={scope === 'all'} onChange={() => setScope('all')} />
            <span>모든 언어</span>
          </label>
        </fieldset>
        <label className={ui.check}>
          <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} />
          <span>이미 만든 문자도 새로 덮어쓰기</span>
        </label>
        <button
          type="button"
          className={`${ui.btn} ${ui.small}`}
          onClick={() => (overwrite && existingCount > 0 ? setConfirm(true) : run())}
        >
          {FAMILY_LABEL[family]} 계열로 채우기
        </button>
        <div aria-live="polite">{msg && <Notice tone={msg.tone}>{msg.text}</Notice>}</div>
      </div>
      <ConfirmDialog
        open={confirm}
        title="기존 문자를 덮어쓸까요?"
        message={<p>이미 만든 문자 {existingCount}개가 새 모양으로 바뀌어요. 기록한 버전은 남지만, 작업 중인 모양은 되돌릴 수 없어요.</p>}
        confirmLabel="덮어쓰기"
        danger
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          run();
        }}
      />
    </details>
  );
}
