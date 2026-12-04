import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  CHARS_BY_LANGUAGE,
  LIMITS,
  SCHEMA_VERSION,
  type CharId,
  type Glyph,
  type Letter,
  type Result,
  type Snapshot,
  type Token,
} from '../domain/types';
import { Envelope } from '../art/Stationery';
import { MagicCircle } from '../art/WorkshopTools';
import { GlyphView } from '../art/GlyphView';
import { BookCover as BookCoverArt, OpenBook } from '../art/Grimoire';
import Notice from '../components/Notice';
import TokenRunes from '../components/TokenRunes';
import { MODE_LABEL } from '../components/labels';
import ui from '../components/ui.module.css';
import { readTextFile } from '../store/files';
import { cipherEngine, repository, runeEngine, sealEngine, shareEngine } from '../store/services';
import styles from './DecodePage.module.css';

type Msg = { tone: 'success' | 'error' | 'warning' | 'info'; text: string } | null;
type BookState =
  | { kind: 'checking' }
  | { kind: 'local'; snapshot: Snapshot; name: string }
  | { kind: 'attached'; snapshot: Snapshot; name: string }
  | { kind: 'missing'; reason: string };

function parseAny(raw: string): Result<Letter> {
  const text = raw.trim();
  if (text.startsWith('SPL')) return shareEngine.fromCopyCode(text);
  if (text.startsWith('{')) return shareEngine.parseLetter(text);
  const m = text.match(/[?&]letter=([^&#\s]+)/);
  if (m) {
    let param = m[1];
    try {
      param = decodeURIComponent(param);
    } catch {
      /* keep raw */
    }
    return shareEngine.parseLinkParam(param);
  }
  return { ok: false, error: { code: 'INVALID_FILE', message: '편지 링크, 복사 코드(SPL…) 또는 .spellletter 내용을 붙여 넣어 주세요.' } };
}

export default function DecodePage() {
  const [params, setParams] = useSearchParams();
  const linkParam = params.get('letter');
  const [letter, setLetter] = useState<Letter | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [paste, setPaste] = useState('');
  const [letterKey, setLetterKey] = useState(0);
  const ids = useId();

  useEffect(() => {
    if (!linkParam) return;
    const r = shareEngine.parseLinkParam(linkParam);
    if (r.ok) {
      setLetter(r.value);
      setLetterKey((k) => k + 1);
      setMsg(null);
    } else setMsg({ tone: 'error', text: `링크의 편지를 읽지 못했어요. ${r.error.message}` });
  }, [linkParam]);

  const load = (r: Result<Letter>) => {
    if (!r.ok) return setMsg({ tone: 'error', text: r.error.message });
    setLetter(r.value);
    setLetterKey((k) => k + 1);
    setMsg(null);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const read = await readTextFile(f, LIMITS.fileBytes);
    if (!read.ok) return setMsg({ tone: 'error', text: read.reason === 'too-large' ? '파일이 너무 커요. 1MB 이하의 .spellletter 파일만 열 수 있어요.' : '파일을 읽지 못했어요.' });
    load(shareEngine.parseLetter(read.text));
  };

  const reset = () => {
    setLetter(null);
    setPaste('');
    setMsg(null);
    if (linkParam) setParams({}, { replace: true });
  };

  return (
    <div className={styles.page}>
      <h1 className={ui.spaceTitle}>
        해독의 방 <span className={ui.spaceTitleEn}>Decoding Chamber</span>
      </h1>

      {!letter ? (
        <div className={styles.receive}>
          <div className={styles.circleStage} aria-hidden="true">
            <MagicCircle className={styles.bigCircle} />
          </div>
          <section className={styles.receivePanel} aria-labelledby={`${ids}-recv`}>
            <h2 id={`${ids}-recv`} className={styles.h2}>
              받은 편지 올려놓기
            </h2>
            <p className={ui.hint}>링크로 받았다면 링크를 열기만 하면 돼요. 파일이나 복사 코드로 받았다면 아래에 올려 주세요.</p>
            <div className={ui.row}>
              <input id={`${ids}-file`} type="file" accept=".spellletter,application/json" className={styles.fileInput} onChange={onFile} />
              <label htmlFor={`${ids}-file`} className={`${ui.btn} ${ui.primary} ${styles.fileLabel}`}>
                .spellletter 파일 열기
              </label>
            </div>
            <div className={ui.field}>
              <label htmlFor={`${ids}-paste`} className={ui.label}>
                복사 코드 또는 링크 붙여넣기
              </label>
              <textarea id={`${ids}-paste`} className={ui.textarea} rows={3} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="SPL2.… 또는 https://…#/decode?letter=…" spellCheck={false} />
            </div>
            <button type="button" className={ui.btn} onClick={() => load(parseAny(paste))} disabled={!paste.trim()}>
              편지 올려놓기
            </button>
            <div aria-live="assertive">{msg && <Notice tone={msg.tone}>{msg.text}</Notice>}</div>
          </section>
        </div>
      ) : (
        <Chamber key={letterKey} letter={letter} onReset={reset} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Chamber({ letter, onReset }: { letter: Letter; onReset: () => void }) {
  const ids = useId();
  const reduce = useReducedMotion();
  const [bookState, setBookState] = useState<BookState>({ kind: 'checking' });
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [text, setText] = useState<string | null>(null);
  /** D77: nothing is decoded until the reader picks a method. */
  const [view, setView] = useState<'choose' | 'auto' | 'manual'>('choose');
  /** auto view: runes → transforming (motion) → text. Once text, stays revealed. */
  const [phase, setPhase] = useState<'runes' | 'transforming' | 'text'>('runes');
  const [importMsg, setImportMsg] = useState<Msg>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const resolveBook = async () => {
    const r = await repository.getSnapshot(letter.bookId, letter.bookVersion);
    if (r.ok) {
      const b = await repository.getBook(letter.bookId);
      setBookState({ kind: 'local', snapshot: r.value, name: b.ok ? b.value.name : '내 마법서' });
      return;
    }
    if (letter.attachedBook) {
      setBookState({ kind: 'attached', snapshot: letter.attachedBook.snapshot, name: letter.attachedBook.book.name });
      return;
    }
    const b = await repository.getBook(letter.bookId);
    setBookState({
      kind: 'missing',
      reason: b.ok
        ? `‘${b.value.name}’은(는) 있지만 이 편지에 필요한 버전 ${letter.bookVersion}이 없어요. 보낸 사람에게 최신 .spellbook 파일을 받아 마법서 보관소에서 가져와 주세요.`
        : `이 편지를 읽을 마법서(버전 ${letter.bookVersion})가 책장에 없어요. 보낸 사람에게 .spellbook 파일을 받아 마법서 보관소에서 가져온 뒤 다시 열어 주세요.`,
    });
  };

  useEffect(() => {
    resolveBook();
  }, [letter]); // resolveBook only reads `letter`

  const keepAttached = async () => {
    if (!letter.attachedBook) return;
    const r = await repository.importBook({
      format: 'spellbook',
      schemaVersion: SCHEMA_VERSION,
      book: letter.attachedBook.book,
      snapshots: [letter.attachedBook.snapshot],
    });
    if (!r.ok) {
      setImportMsg({
        tone: r.error.code === 'IMPORT_CONFLICT' ? 'warning' : 'error',
        text: r.error.code === 'IMPORT_CONFLICT' ? '같은 마법서의 다른 내용이 이미 있어 기존 마법서를 그대로 두었어요. 첨부된 마법서로 계속 읽을 수 있어요.' : r.error.message,
      });
      return;
    }
    setImportMsg({ tone: 'success', text: r.value.status === 'reused' ? '이미 책장에 같은 마법서가 있어요.' : '첨부된 마법서를 책장에 보관했어요.' });
  };

  const unlock = async () => {
    if (bookState.kind !== 'local' && bookState.kind !== 'attached') return;
    setBusy(true);
    setError(null);
    const r = await sealEngine.open(letter, bookState.snapshot, letter.mode === 'plain' ? undefined : secret);
    setBusy(false);
    setSecret('');
    if (!r.ok) {
      setError(
        r.error.code === 'OPEN_FAILED'
          ? letter.mode === 'riddle'
            ? '봉인이 열리지 않았어요. 답이 다르거나 편지가 손상되었어요. 대소문자와 띄어쓰기를 확인해 주세요.'
            : '봉인이 열리지 않았어요. 비밀 주문이 다르거나 편지가 손상되었어요.'
          : r.error.message,
      );
      setShakeKey((k) => k + 1);
      return;
    }
    const d = cipherEngine.decode(r.value, bookState.snapshot);
    if (!d.ok) {
      setError(d.error.message);
      setShakeKey((k) => k + 1);
      return;
    }
    setTokens(r.value);
    setText(d.value);
    setView('choose');
    setPhase('runes');
  };

  /** Starts auto decoding: rune → letter motion, or an instant switch with reduced motion. */
  const chooseAuto = () => {
    setView('auto');
    setPhase((p) => (p === 'text' ? 'text' : reduce ? 'text' : 'transforming'));
  };
  const chooseManual = () => setView('manual');

  // runes → letters transformation (auto view); no timer until the reader chooses auto
  useEffect(() => {
    if (view !== 'auto' || phase !== 'transforming') return;
    const t = window.setTimeout(() => setPhase('text'), reduce ? 0 : 1500);
    return () => window.clearTimeout(t);
  }, [view, phase, reduce]);

  /** Focus the result and bring its top into view, so the choice buttons sit clear of the fixed install button. */
  const focusResult = () => {
    const el = resultRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  };

  useEffect(() => {
    if (tokens) focusResult();
  }, [tokens]); // focusResult only reads refs

  // the choice buttons unmount once a method is picked: keep focus inside the result
  const chosen = view !== 'choose';
  useEffect(() => {
    if (chosen) focusResult();
  }, [chosen]);

  const unlocked = tokens !== null && text !== null;
  const snapshot = bookState.kind === 'local' || bookState.kind === 'attached' ? bookState.snapshot : null;

  return (
    <div className={`${styles.chamber} ${unlocked ? styles.lit : ''} ${unlocked && view === 'manual' ? styles.wide : ''}`}>
      <div className={styles.stage}>
        <div className={styles.circleStage} aria-hidden="true">
          <MagicCircle className={styles.bigCircle} />
        </div>
        <motion.div
          key={shakeKey}
          className={styles.envelopeWrap}
          animate={shakeKey && !reduce ? { x: [0, -10, 9, -6, 4, 0] } : { x: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Envelope
            state={unlocked ? 'opening' : 'sealed'}
            mode={letter.mode}
            className={styles.envelope}
            title={unlocked ? '열린 편지 봉투' : `${MODE_LABEL[letter.mode]} 봉인된 편지 봉투`}
          />
        </motion.div>
      </div>

      <div className={styles.side}>
        {!unlocked && (
          <section className={styles.panel} aria-labelledby={`${ids}-seal`}>
            <h2 id={`${ids}-seal`} className={styles.h2}>
              {MODE_LABEL[letter.mode]} 봉인 편지
            </h2>
            {bookState.kind === 'checking' && <p role="status">필요한 마법서를 찾는 중…</p>}
            {bookState.kind === 'missing' && (
              <Notice tone="warning" live>
                <p>{bookState.reason}</p>
                <p>
                  <Link to="/library">마법서 보관소로 가기</Link>
                </p>
              </Notice>
            )}
            {bookState.kind === 'local' && <Notice tone="success">책장의 ‘{bookState.name}’ 버전 {letter.bookVersion}으로 읽을 수 있어요.</Notice>}
            {bookState.kind === 'attached' && letter.attachedBook && (
              <div className={styles.attached}>
                <BookCoverArt cover={letter.attachedBook.book.cover} className={styles.attachedCover} />
                <div>
                  <p>편지에 ‘{bookState.name}’ 마법서(버전 {letter.bookVersion})가 함께 왔어요. 이 마법서로 읽을 수 있어요.</p>
                  <button type="button" className={`${ui.btn} ${ui.small}`} onClick={keepAttached}>
                    책장에 보관하기
                  </button>
                  <div aria-live="polite">{importMsg && <Notice tone={importMsg.tone}>{importMsg.text}</Notice>}</div>
                </div>
              </div>
            )}

            {snapshot && (
              <form
                className={styles.unlock}
                onSubmit={(e) => {
                  e.preventDefault();
                  unlock();
                }}
              >
                {letter.mode === 'riddle' && (
                  <p className={styles.question}>
                    <span className={styles.qMark}>수수께끼</span> {letter.question}
                  </p>
                )}
                {letter.mode !== 'plain' && (
                  <div className={ui.field}>
                    <label htmlFor={`${ids}-secret`} className={ui.label}>
                      {letter.mode === 'spell' ? '비밀 주문' : '답'}
                    </label>
                    <input
                      id={`${ids}-secret`}
                      type={letter.mode === 'spell' ? 'password' : 'text'}
                      className={ui.input}
                      value={secret}
                      onChange={(e) => setSecret(e.target.value)}
                      autoComplete="off"
                      spellCheck={false}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={letter.mode === 'riddle' ? `${ids}-err ${ids}-rule` : `${ids}-err`}
                    />
                    {letter.mode === 'riddle' && (
                      <p id={`${ids}-rule`} className={ui.hint}>
                        앞뒤 공백은 무시하고, 대소문자와 띄어쓰기는 정확히 맞춰야 해요.
                      </p>
                    )}
                  </div>
                )}
                <button type="submit" className={`${ui.btn} ${ui.primary}`} disabled={busy || (letter.mode !== 'plain' && !secret)}>
                  {busy ? '봉인을 푸는 중…' : '봉인 풀기'}
                </button>
                <div id={`${ids}-err`} aria-live="assertive">
                  {error && <Notice tone="error">{error}</Notice>}
                </div>
              </form>
            )}
            <button type="button" className={`${ui.btn} ${ui.quiet}`} onClick={onReset}>
              다른 편지 열기
            </button>
          </section>
        )}
        {unlocked && snapshot && (
          <div className={styles.result} ref={resultRef} tabIndex={-1} aria-labelledby={`${ids}-res`}>
            <div className={styles.resultHead}>
              <h2 id={`${ids}-res`} className={styles.h2}>
                봉인이 풀렸어요
              </h2>
              {view !== 'choose' && (
                <div className={styles.viewSwitch} role="group" aria-label="해독 방법 바꾸기">
                  <button type="button" className={`${ui.btn} ${ui.small} ${view === 'auto' ? ui.primary : ''}`} aria-pressed={view === 'auto'} onClick={chooseAuto}>
                    자동 해독
                  </button>
                  <button type="button" className={`${ui.btn} ${ui.small} ${view === 'manual' ? ui.primary : ''}`} aria-pressed={view === 'manual'} onClick={chooseManual}>
                    직접 해독
                  </button>
                </div>
              )}
            </div>

            {view === 'choose' && (
              <div className={styles.choose}>
                <div className={styles.letterSheet}>
                  <TokenRunes tokens={tokens} label="룬으로 적힌 편지" />
                </div>
                <p className={ui.hint} id={`${ids}-choose`}>
                  편지가 아직 룬으로 적혀 있어요. 어떻게 읽을지 골라 주세요.
                </p>
                <div className={styles.chooseActions} role="group" aria-labelledby={`${ids}-choose`}>
                  <button type="button" className={`${ui.btn} ${ui.primary} ${styles.chooseBtn}`} onClick={chooseAuto} aria-describedby={`${ids}-ca`}>
                    자동 해독하기
                    <span id={`${ids}-ca`} className={styles.chooseSub} aria-hidden="true">
                      룬이 글자로 바뀌어요
                    </span>
                  </button>
                  <button type="button" className={`${ui.btn} ${styles.chooseBtn}`} onClick={chooseManual} aria-describedby={`${ids}-cm`}>
                    직접 해독하기
                    <span id={`${ids}-cm`} className={styles.chooseSub} aria-hidden="true">
                      마법서와 대조해 풀어요
                    </span>
                  </button>
                </div>
              </div>
            )}

            {view === 'auto' && (
              <div className={styles.letterSheet}>
                {phase !== 'text' ? (
                  <div key="runes">
                    <motion.div
                      initial={false}
                      animate={phase === 'transforming' && !reduce ? { opacity: [1, 1, 0.1], filter: ['blur(0px)', 'blur(0px)', 'blur(4px)'], y: [0, -2, -6] } : { opacity: 1 }}
                      transition={{ duration: 1.5, times: [0, 0.35, 1], ease: 'easeIn' }}
                    >
                      <TokenRunes tokens={tokens} label="룬으로 적힌 편지" />
                    </motion.div>
                    <p className={styles.transforming} role="status">
                      룬이 글자로 바뀌는 중…
                    </p>
                  </div>
                ) : (
                  <motion.div key="text" initial={reduce ? false : { opacity: 0, filter: 'blur(3px)', y: 4 }} animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }} transition={{ duration: 0.8 }}>
                    <p className={styles.letterText}>{text}</p>
                  </motion.div>
                )}
                <p className={styles.srStatus} aria-live="polite">
                  {phase === 'text' ? '편지가 모두 해독되었어요.' : ''}
                </p>
              </div>
            )}

            {view === 'manual' && <ManualDecode tokens={tokens} snapshot={snapshot} text={text} onAuto={chooseAuto} />}
            <button type="button" className={`${ui.btn} ${ui.quiet}`} onClick={onReset}>
              다른 편지 열기
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Manual decoding (P1)                                                */
/* ------------------------------------------------------------------ */

function collectGlyphs(tokens: Token[]): Glyph[] {
  const out: Glyph[] = [];
  for (const t of tokens) {
    if (t.t === 'g') out.push(t.g);
    else if (t.t === 'syl') out.push(...t.cho, ...t.jung, ...t.jong);
    else if (t.t === 'jamo') out.push(...t.g);
  }
  return out;
}

function ManualDecode({ tokens, snapshot, text, onAuto }: { tokens: Token[]; snapshot: Snapshot; text: string; onAuto: () => void }) {
  const ids = useId();
  const { unique, answer } = useMemo(() => {
    const reverse = new Map<string, CharId>();
    (Object.entries(snapshot.mapping) as [CharId, Glyph][]).forEach(([c, g]) => g && reverse.set(runeEngine.glyphSignature(g), c));
    const seen = new Map<string, Glyph>();
    collectGlyphs(tokens).forEach((g) => {
      const s = runeEngine.glyphSignature(g);
      if (!seen.has(s)) seen.set(s, g);
    });
    return { unique: [...seen.entries()].slice(0, 60), answer: reverse };
  }, [tokens, snapshot]);

  const [guess, setGuess] = useState<Record<string, string>>({});
  const correct = unique.filter(([s]) => (guess[s] ?? '').trim().toUpperCase() === answer.get(s)).length;
  const done = correct === unique.length && unique.length > 0;

  return (
    <div className={styles.manual}>
      <p className={ui.hint}>마법서의 문자표와 편지의 룬을 대조해, 각 룬이 어떤 글자인지 적어 보세요. 언제든 자동 해독으로 바꿀 수 있어요.</p>
      <div className={styles.manualGrid}>
        <OpenBook cover={undefined} className={styles.refBook}>
          <dl className={styles.refList} aria-label="마법서 문자표">
            {snapshot.enabledLanguages.flatMap((l) =>
              CHARS_BY_LANGUAGE[l].map((c) => {
                const g = snapshot.mapping[c];
                return (
                  <div key={c} className={styles.refItem}>
                    <dt>{c}</dt>
                    <dd>{g ? <GlyphView glyph={g} size={20} /> : '–'}</dd>
                  </div>
                );
              }),
            )}
          </dl>
        </OpenBook>
        <div className={styles.guessCol}>
          <div className={styles.letterSheet}>
            <TokenRunes tokens={tokens} size={22} label="해독할 룬 편지" />
          </div>
          <p className={styles.progressText} aria-live="polite">
            맞힌 룬 {correct} / {unique.length}
          </p>
          <ol className={styles.guessList}>
            {unique.map(([sig, g], i) => {
              const v = guess[sig] ?? '';
              const isRight = v.trim().toUpperCase() === answer.get(sig);
              const tried = v.trim().length > 0;
              return (
                <li key={sig} className={`${styles.guessItem} ${tried ? (isRight ? styles.right : styles.wrong) : ''}`}>
                  <span className={styles.guessGlyph}>
                    <GlyphView glyph={g} size={30} />
                  </span>
                  <label htmlFor={`${ids}-${i}`} className={ui.srOnly}>
                    {i + 1}번째 룬의 글자
                  </label>
                  <input
                    id={`${ids}-${i}`}
                    className={`${ui.input} ${styles.guessInput}`}
                    value={v}
                    maxLength={2}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    aria-describedby={`${ids}-${i}-m`}
                    onChange={(e) => setGuess((cur) => ({ ...cur, [sig]: e.target.value }))}
                  />
                  <span id={`${ids}-${i}-m`} className={styles.mark}>
                    {tried ? (isRight ? '맞음' : '다시') : ''}
                  </span>
                </li>
              );
            })}
          </ol>
          {done && (
            <Notice tone="success" live>
              모든 룬을 맞혔어요! 편지: {text}
            </Notice>
          )}
          <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={onAuto}>
            자동 해독으로 바꾸기
          </button>
        </div>
      </div>
    </div>
  );
}
