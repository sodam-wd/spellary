import { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { LIMITS, type Book, type Letter, type SealMode, type Snapshot, type Token } from '../domain/types';
import { Envelope, LetterPaper } from '../art/Stationery';
import Notice, { LoadingState } from '../components/Notice';
import TokenRunes from '../components/TokenRunes';
import { MODE_DESC, MODE_LABEL } from '../components/labels';
import ui from '../components/ui.module.css';
import { copyText, downloadText, safeFileName } from '../store/files';
import { cipherEngine, repository, sealEngine, shareEngine } from '../store/services';
import { detectSupport } from '../store/support';
import { useUi } from '../store/ui';
import styles from './PostPage.module.css';

type Step = 'compose' | 'enchanted' | 'sealed';
type Msg = { tone: 'success' | 'error' | 'warning' | 'info'; text: string } | null;

const MODES: SealMode[] = ['plain', 'spell', 'riddle'];
const SHORT_SECRET = 8;

export default function PostPage() {
  const ids = useId();
  const reduce = useReducedMotion();
  const support = useMemo(() => detectSupport(), []);
  const activeBookId = useUi((s) => s.activeBookId);
  const setActive = useUi((s) => s.setActiveBookId);

  const [books, setBooks] = useState<Book[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bookId, setBookId] = useState<string>('');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);

  const [text, setText] = useState('');
  const [mode, setMode] = useState<SealMode>('plain');
  const [secret, setSecret] = useState('');
  const [secret2, setSecret2] = useState('');
  const [question, setQuestion] = useState('');
  const [attach, setAttach] = useState(false);

  const [step, setStep] = useState<Step>('compose');
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [unsupported, setUnsupported] = useState<string[]>([]);
  const [letter, setLetter] = useState<Letter | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [shareMsg, setShareMsg] = useState<Msg>(null);

  useEffect(() => {
    let alive = true;
    repository.listBooks().then((r) => {
      if (!alive) return;
      if (!r.ok) {
        setBooks([]);
        setLoadError(r.error.message);
        return;
      }
      const usable = r.value.filter((b) => b.currentVersion > 0).sort((a, b) => b.updatedAt - a.updatedAt);
      setBooks(usable);
      const pick = usable.find((b) => b.id === activeBookId) ?? usable[0];
      if (pick) setBookId(pick.id);
    });
    return () => {
      alive = false;
    };
  }, []);

  const book = books?.find((b) => b.id === bookId) ?? null;

  useEffect(() => {
    if (!book) {
      setSnapshot(null);
      return;
    }
    let alive = true;
    repository.getSnapshot(book.id, book.currentVersion).then((r) => {
      if (!alive) return;
      if (r.ok) setSnapshot(r.value);
      else {
        setSnapshot(null);
        setMsg({ tone: 'error', text: r.error.message });
      }
    });
    return () => {
      alive = false;
    };
  }, [book]);

  /** Any change after enchanting returns to compose (sealed letter is discarded). */
  const touch = () => {
    if (step !== 'compose') {
      setStep('compose');
      setTokens(null);
      setLetter(null);
      setShareMsg(null);
    }
    setMsg(null);
  };

  const enchant = () => {
    if (!snapshot || !book) return setMsg({ tone: 'error', text: '편지에 쓸 마법서를 골라 주세요.' });
    const r = cipherEngine.encode(text, snapshot);
    if (!r.ok) {
      const missing = r.error.code === 'MISSING_MAPPING' && Array.isArray(r.error.data) ? (r.error.data as string[]) : null;
      setMsg({
        tone: 'error',
        text: missing
          ? `‘${book.name}’에 아직 모양이 없는 문자가 있어 봉인할 수 없어요: ${missing.join(' ')}. 공방에서 채운 뒤 다시 기록해 주세요.`
          : r.error.message,
      });
      return;
    }
    setTokens(r.value.tokens);
    setUnsupported(r.value.unsupported);
    setStep('enchanted');
    setMsg(null);
  };

  const sealIt = async () => {
    if (!tokens || !book || !snapshot) return;
    if (mode !== 'plain') {
      if (!support.subtleCrypto) return setMsg({ tone: 'error', text: '이 브라우저는 비밀 봉인(Web Crypto)을 지원하지 않아요. 일반 봉인만 쓸 수 있어요.' });
      if (mode === 'spell') {
        if (!secret) return setMsg({ tone: 'error', text: '비밀 주문을 적어 주세요.' });
        if (secret !== secret2) return setMsg({ tone: 'error', text: '비밀 주문 확인이 일치하지 않아요.' });
      } else {
        if (!question.trim()) return setMsg({ tone: 'error', text: '수수께끼 질문을 적어 주세요.' });
        if (!sealEngine.normalizeAnswer(secret)) return setMsg({ tone: 'error', text: '수수께끼의 답을 적어 주세요.' });
      }
    }
    setBusy(true);
    setMsg({ tone: 'info', text: mode === 'plain' ? '봉인하는 중…' : '비밀 봉인을 거는 중… (몇 초 걸릴 수 있어요)' });
    const r = await sealEngine.seal({
      tokens,
      snapshot,
      bookId: book.id,
      bookVersion: snapshot.version,
      mode,
      ...(mode !== 'plain' ? { secret } : {}),
      ...(mode === 'riddle' ? { question: question.trim() } : {}),
      ...(attach ? { attachedBook: { book: { id: book.id, name: book.name, cover: book.cover }, snapshot } } : {}),
    });
    setBusy(false);
    // secrets are never kept after sealing
    setSecret('');
    setSecret2('');
    if (!r.ok) return setMsg({ tone: 'error', text: r.error.message });
    setLetter(r.value);
    setStep('sealed');
    setActive(book.id);
    setMsg({ tone: 'success', text: '편지를 봉인했어요. 아래에서 보내는 방법을 골라 주세요.' });
  };

  const link = useMemo(() => {
    if (!letter) return null;
    const base = window.location.href.split('#')[0];
    return shareEngine.letterToLink(letter, base);
  }, [letter]);
  const code = useMemo(() => (letter ? shareEngine.toCopyCode(letter) : ''), [letter]);

  const doCopy = async (value: string, what: string) => {
    const okCopy = await copyText(value);
    setShareMsg(okCopy ? { tone: 'success', text: `${what}를 복사했어요.` } : { tone: 'warning', text: `복사하지 못했어요. 칸을 길게 눌러 직접 복사해 주세요.` });
  };

  const download = () => {
    if (!letter || !book) return;
    downloadText(`${safeFileName(book.name)}-letter.spellletter`, shareEngine.serializeLetter(letter));
    setShareMsg({ tone: 'success', text: '.spellletter 파일을 저장했어요. 메신저나 메일로 파일을 보내 주세요.' });
  };

  if (books === null) return <div className={styles.page}><LoadingState label="우체국 문을 여는 중…" /></div>;

  return (
    <div className={styles.page}>
      <h1 className={ui.spaceTitle}>
        달빛 우체국 <span className={ui.spaceTitleEn}>Moon Post</span>
      </h1>
      {loadError && (
        <Notice tone="error" live>
          {loadError}
        </Notice>
      )}

      {books.length === 0 ? (
        <div className={styles.emptyDesk}>
          <Notice tone="info">
            <p>편지를 쓰려면 기록된 마법서가 필요해요. 룬 공방에서 마법서를 만들고 ‘마법서에 기록하기’를 눌러 주세요.</p>
          </Notice>
          <div className={ui.row}>
            <Link to="/atelier" className={`${ui.btn} ${ui.primary}`}>
              룬 공방으로
            </Link>
            <Link to="/library" className={ui.btn}>
              마법서 가져오기
            </Link>
          </div>
        </div>
      ) : (
        <div className={styles.desk}>
          {/* Left: letter paper */}
          <section className={styles.paperCol} aria-labelledby={`${ids}-paper`}>
            <h2 id={`${ids}-paper`} className={ui.srOnly}>
              편지지
            </h2>
            <LetterPaper className={styles.paper}>
              <label htmlFor={`${ids}-text`} className={styles.paperLabel}>
                편지 내용
              </label>
              <textarea
                id={`${ids}-text`}
                className={styles.textarea}
                value={text}
                maxLength={LIMITS.messageUnits}
                onChange={(e) => {
                  setText(e.target.value);
                  touch();
                }}
                placeholder="소중한 친구에게 마법을 담아 적어 보세요."
                rows={10}
                aria-describedby={`${ids}-count`}
              />
              <p id={`${ids}-count`} className={styles.count}>
                {text.length.toLocaleString('ko-KR')} / {LIMITS.messageUnits.toLocaleString('ko-KR')}자
              </p>
            </LetterPaper>

            {tokens && (step === 'enchanted' || mode === 'plain') && (
              <motion.div
                className={styles.preview}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <h3 className={styles.h3}>룬 변환 미리보기</h3>
                <TokenRunes tokens={tokens} label="편지를 룬으로 바꾼 모습" className={styles.runes} />
                {unsupported.length > 0 && (
                  <Notice tone="warning">지원하지 않는 문자는 그대로 남아요: {unsupported.slice(0, 12).join(' ')}</Notice>
                )}
              </motion.div>
            )}
          </section>

          {/* Right: seal settings */}
          <section className={styles.sealCol} aria-labelledby={`${ids}-seal`}>
            <h2 id={`${ids}-seal`} className={styles.h2}>
              봉인 준비
            </h2>
            <div className={ui.field}>
              <label htmlFor={`${ids}-book`} className={ui.label}>
                마법서
              </label>
              <select
                id={`${ids}-book`}
                className={ui.select}
                value={bookId}
                onChange={(e) => {
                  setBookId(e.target.value);
                  touch();
                }}
              >
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (버전 {b.currentVersion})
                  </option>
                ))}
              </select>
            </div>

            <fieldset className={ui.choices}>
              <legend>봉인 방식</legend>
              {MODES.map((m) => (
                <label key={m} className={ui.choice}>
                  <input
                    type="radio"
                    name={`${ids}-mode`}
                    checked={mode === m}
                    disabled={m !== 'plain' && !support.subtleCrypto}
                    onChange={() => {
                      setMode(m);
                      setSecret('');
                      setSecret2('');
                      touch();
                    }}
                  />
                  <span>{MODE_LABEL[m]}</span>
                </label>
              ))}
            </fieldset>
            <Notice tone={mode === 'plain' ? 'warning' : 'info'}>{MODE_DESC[mode]}</Notice>

            {mode === 'spell' && (
              <div className={styles.secretBox}>
                <div className={ui.field}>
                  <label htmlFor={`${ids}-pw`} className={ui.label}>
                    비밀 주문
                  </label>
                  <input
                    id={`${ids}-pw`}
                    type="password"
                    className={ui.input}
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                    autoComplete="new-password"
                    aria-describedby={`${ids}-pw-hint`}
                  />
                </div>
                <div className={ui.field}>
                  <label htmlFor={`${ids}-pw2`} className={ui.label}>
                    비밀 주문 확인
                  </label>
                  <input id={`${ids}-pw2`} type="password" className={ui.input} value={secret2} onChange={(e) => setSecret2(e.target.value)} autoComplete="new-password" />
                </div>
                <p id={`${ids}-pw-hint`} className={ui.hint}>
                  비밀 주문은 어디에도 저장되지 않아 잊으면 되찾을 수 없어요. 짧거나 쉬운 주문은 추측으로 풀릴 수 있으니 길게 지어 주세요. 받는 사람에게는 편지와 다른 경로로 알려 주세요.
                </p>
                {secret && secret.length < SHORT_SECRET && <Notice tone="warning">주문이 짧아요. {SHORT_SECRET}자 이상을 권해요.</Notice>}
              </div>
            )}

            {mode === 'riddle' && (
              <div className={styles.secretBox}>
                <div className={ui.field}>
                  <label htmlFor={`${ids}-q`} className={ui.label}>
                    수수께끼 질문 (공개돼요)
                  </label>
                  <input
                    id={`${ids}-q`}
                    className={ui.input}
                    value={question}
                    maxLength={LIMITS.question}
                    onChange={(e) => {
                      setQuestion(e.target.value);
                      touch();
                    }}
                    placeholder="예: 우리가 처음 함께 본 별자리는?"
                  />
                </div>
                <div className={ui.field}>
                  <label htmlFor={`${ids}-ans`} className={ui.label}>
                    답
                  </label>
                  <input
                    id={`${ids}-ans`}
                    className={ui.input}
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    aria-describedby={`${ids}-ans-hint`}
                  />
                </div>
                <p id={`${ids}-ans-hint`} className={ui.hint}>
                  답은 앞뒤 공백만 무시하고, 대소문자와 띄어쓰기까지 정확히 같아야 열려요. 답은 저장되지 않아 잊으면 되찾을 수 없어요. 짧은 답은 추측으로 풀릴 수 있어요.
                </p>
                {secret && sealEngine.normalizeAnswer(secret).length < 4 && <Notice tone="warning">답이 아주 짧아 추측으로 열릴 수 있어요.</Notice>}
              </div>
            )}

            <label className={ui.check}>
              <input
                type="checkbox"
                checked={attach}
                onChange={(e) => {
                  setAttach(e.target.checked);
                  touch();
                }}
              />
              <span>
                마법서 함께 보내기
                <br />
                <small className={ui.hint}>받는 사람이 마법서 없이도 읽을 수 있어요. 첨부한 마법서는 누구나 볼 수 있는 공개 사전이 돼요.</small>
              </span>
            </label>

            <div className={styles.envelopeBox}>
              <motion.div
                key={step === 'sealed' ? 'sealed' : 'open'}
                initial={reduce ? false : step === 'sealed' ? { scale: 1.06, rotate: -2 } : { opacity: 0.6 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ duration: 0.5, ease: [0.2, 0.7, 0.3, 1] }}
              >
                <Envelope
                  state={step === 'sealed' ? 'sealed' : 'open'}
                  mode={mode}
                  className={styles.envelope}
                  title={step === 'sealed' ? `${MODE_LABEL[mode]} 봉인된 봉투` : '열린 봉투 미리보기'}
                />
              </motion.div>
            </div>

            <div className={styles.steps}>
              <button type="button" className={`${ui.btn} ${step === 'compose' ? ui.primary : ''}`} onClick={enchant} disabled={!snapshot || busy || !text.trim()}>
                1. 주문 걸기
              </button>
              <button type="button" className={`${ui.btn} ${step === 'enchanted' ? ui.primary : ''}`} onClick={sealIt} disabled={step === 'compose' || busy}>
                {busy ? '봉인하는 중…' : '2. 봉인하기'}
              </button>
            </div>
            <div aria-live="polite">{msg && <Notice tone={msg.tone}>{msg.text}</Notice>}</div>

            {step === 'sealed' && letter && (
              <section className={styles.share} aria-labelledby={`${ids}-share`}>
                <h3 id={`${ids}-share`} className={styles.h3}>
                  3. 보내기
                </h3>
                {link?.ok ? (
                  <div className={ui.field}>
                    <label htmlFor={`${ids}-link`} className={ui.label}>
                      공유 링크 (추천)
                    </label>
                    <div className={styles.copyRow}>
                      <input id={`${ids}-link`} className={ui.input} readOnly value={link.value} onFocus={(e) => e.currentTarget.select()} />
                      <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={() => doCopy(link.value, '링크')}>
                        링크 복사
                      </button>
                    </div>
                    <p className={ui.hint}>링크는 브라우저 기록이나 메신저 미리보기에 남을 수 있어요.{mode === 'plain' ? ' 일반 봉인은 마법서가 있으면 누구나 읽을 수 있어요.' : ''}</p>
                  </div>
                ) : (
                  <Notice tone="info">편지가 길어 링크로는 보낼 수 없어요. 파일이나 복사 코드로 보내 주세요.</Notice>
                )}
                <div className={ui.row}>
                  <button type="button" className={ui.btn} onClick={download}>
                    .spellletter 파일 저장
                  </button>
                  <button type="button" className={ui.btn} onClick={() => doCopy(code, '복사 코드')}>
                    복사 코드 복사
                  </button>
                </div>
                <details className={styles.codeDetails}>
                  <summary>복사 코드 보기</summary>
                  <label htmlFor={`${ids}-code`} className={ui.srOnly}>
                    복사 코드
                  </label>
                  <textarea id={`${ids}-code`} className={`${ui.textarea} ${styles.code}`} readOnly value={code} rows={4} onFocus={(e) => e.currentTarget.select()} />
                </details>
                {!attach && <p className={ui.hint}>받는 사람에게 ‘{book?.name}’ 버전 {letter.bookVersion} 마법서가 있어야 해요. 없다면 마법서 보관소에서 내보낸 파일도 함께 보내 주세요.</p>}
                <div aria-live="polite">{shareMsg && <Notice tone={shareMsg.tone}>{shareMsg.text}</Notice>}</div>
              </section>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
