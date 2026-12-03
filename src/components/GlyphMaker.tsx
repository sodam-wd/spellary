import { useEffect, useId, useReducer, useRef, useState, type KeyboardEvent } from 'react';
import {
  LIMITS,
  SYMBOL_IDS,
  type AtomicGlyph,
  type CharId,
  type Glyph,
  type GlyphKind,
  type RuneTransform,
  type SymbolId,
} from '../domain/types';
import { GlyphView } from '../art/GlyphView';
import { SymbolArt } from '../art/Symbols';
import { runeEngine } from '../store/services';
import { canRedo, canUndo, emptyEditor, runeEditorReducer } from '../store/runeEditor';
import { useUi } from '../store/ui';
import RuneEditor from './RuneEditor';
import Notice from './Notice';
import { KIND_LABEL, KIND_SUB, SYMBOL_LABEL } from './labels';
import ui from './ui.module.css';
import styles from './GlyphMaker.module.css';

const KINDS: GlyphKind[] = ['rune', 'symbol', 'number', 'combo'];

interface Props {
  char: CharId;
  glyph?: Glyph;
  /** Returns an error message when the glyph was refused (duplicate, invalid). */
  onRecord: (g: Glyph) => string | null;
  onRemove: () => void;
}

export function describeGlyph(g: Glyph): string {
  switch (g.kind) {
    case 'rune':
      return `룬, 획 ${g.strokes.length}개`;
    case 'symbol':
      return `상징 ${SYMBOL_LABEL[g.id]}`;
    case 'number':
      return `숫자 ${g.digits}`;
    case 'combo':
      return `조합: ${g.parts.map(describeGlyph).join(' + ')}`;
  }
}

export default function GlyphMaker({ char, glyph, onRecord, onRemove }: Props) {
  const storeKind = useUi((s) => s.editorKind);
  const setStoreKind = useUi((s) => s.setEditorKind);
  const [kind, setKindState] = useState<GlyphKind>(glyph?.kind ?? storeKind);
  const setKind = (k: GlyphKind) => {
    setKindState(k);
    setStoreKind(k);
  };
  const baseId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [rune, dispatch] = useReducer(runeEditorReducer, glyph?.kind === 'rune' ? glyph.strokes : [], emptyEditor);
  const [symbol, setSymbol] = useState<SymbolId | null>(glyph?.kind === 'symbol' ? glyph.id : null);
  const [digits, setDigits] = useState(glyph?.kind === 'number' ? glyph.digits : '');
  const [parts, setParts] = useState<AtomicGlyph[]>(glyph?.kind === 'combo' ? glyph.parts : []);
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  /*
   * Keep the editors in sync with the recorded glyph. When the glyph changes
   * from outside (auto-generation, overwrite, book load) the editors reload it;
   * a glyph we just recorded ourselves is skipped so undo history survives.
   */
  const glyphSig = glyph ? runeEngine.glyphSignature(glyph) : '';
  const syncedSig = useRef(glyphSig);
  useEffect(() => {
    if (glyphSig === syncedSig.current) return;
    syncedSig.current = glyphSig;
    dispatch({ type: 'load', strokes: glyph?.kind === 'rune' ? glyph.strokes : [] });
    setSymbol(glyph?.kind === 'symbol' ? glyph.id : null);
    setDigits(glyph?.kind === 'number' ? glyph.digits : '');
    setParts(glyph?.kind === 'combo' ? glyph.parts : []);
    if (glyph) setKindState(glyph.kind);
  }, [glyphSig, glyph]);

  const record = (g: Glyph) => {
    const v = runeEngine.validateGlyph(g);
    if (!v.ok) {
      setMessage({ tone: 'error', text: v.error.message });
      return;
    }
    const refused = onRecord(v.value);
    if (!refused) syncedSig.current = runeEngine.glyphSignature(v.value);
    setMessage(refused ? { tone: 'error', text: refused } : { tone: 'success', text: `${char}에 ${describeGlyph(v.value)}을(를) 기록했어요.` });
  };

  const transform = (op: RuneTransform) => {
    if (!rune.strokes.length) return;
    const next = runeEngine.transformRune({ kind: 'rune', strokes: rune.strokes }, op);
    dispatch({ type: 'set', strokes: next.strokes });
  };

  const currentRune = (): AtomicGlyph | null => {
    const strokes = rune.current.length ? [...rune.strokes, rune.current] : rune.strokes;
    return strokes.length ? { kind: 'rune', strokes } : null;
  };

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let n = i;
    if (e.key === 'ArrowRight') n = (i + 1) % KINDS.length;
    else if (e.key === 'ArrowLeft') n = (i + KINDS.length - 1) % KINDS.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = KINDS.length - 1;
    else return;
    e.preventDefault();
    setKind(KINDS[n]);
    tabRefs.current[n]?.focus();
  };

  const digitsValid = /^[0-9]{1,4}$/.test(digits);
  const addPart = (p: AtomicGlyph | null) => {
    if (!p) return;
    if (parts.length >= LIMITS.comboParts) {
      setMessage({ tone: 'error', text: `조합은 ${LIMITS.comboParts}개까지 담을 수 있어요.` });
      return;
    }
    setParts([...parts, p]);
    setMessage(null);
  };
  const movePart = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= parts.length) return;
    const next = [...parts];
    [next[i], next[j]] = [next[j], next[i]];
    setParts(next);
  };

  return (
    <div className={styles.maker}>
      <div className={styles.head}>
        <div className={styles.charBadge} aria-hidden="true">
          {char}
        </div>
        <div>
          <h2 className={styles.title}>
            <span className={ui.srOnly}>선택한 문자 </span>‘{char}’의 문자 만들기
          </h2>
          <p className={styles.current}>
            {glyph ? `지금 기록: ${describeGlyph(glyph)}` : '아직 기록된 모양이 없어요.'}
          </p>
        </div>
        {glyph && (
          <div className={styles.headGlyph}>
            <GlyphView glyph={glyph} size={56} title={`${char}의 현재 모양`} />
          </div>
        )}
      </div>

      <div role="tablist" aria-label="제작 방식" className={styles.tabs}>
        {KINDS.map((k, i) => (
          <button
            key={k}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            role="tab"
            type="button"
            id={`${baseId}-tab-${k}`}
            aria-selected={kind === k}
            aria-controls={`${baseId}-panel`}
            tabIndex={kind === k ? 0 : -1}
            className={`${styles.tab} ${kind === k ? styles.tabOn : ''}`}
            onClick={() => setKind(k)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            <span className={styles.tabKo}>{KIND_LABEL[k]}</span>
            <span className={styles.tabEn}>{KIND_SUB[k].split(' · ')[0]}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${kind}`} className={styles.panel}>
        <p className={styles.panelHint}>{KIND_SUB[kind]}</p>

        {kind === 'rune' && (
          <>
            <RuneEditor state={rune} dispatch={dispatch} label={`${char}의 룬을 그리는 9점 마법진`} />
            <div className={styles.toolbar} role="toolbar" aria-label="룬 도구">
              <button type="button" className={`${ui.btn} ${ui.small}`} onClick={() => dispatch({ type: 'endStroke' })} disabled={!rune.current.length}>
                획 종료
              </button>
              <button
                type="button"
                className={`${ui.btn} ${ui.small}`}
                onClick={() => dispatch({ type: 'endStroke' })}
                disabled={rune.strokes.length >= LIMITS.strokesPerRune}
                title="지금 획을 마치고 새 획을 시작해요"
              >
                획 추가
              </button>
              <button type="button" className={`${ui.btn} ${ui.small}`} onClick={() => dispatch({ type: 'undo' })} disabled={!canUndo(rune)}>
                실행 취소
              </button>
              <button type="button" className={`${ui.btn} ${ui.small}`} onClick={() => dispatch({ type: 'redo' })} disabled={!canRedo(rune)}>
                다시 실행
              </button>
              <button type="button" className={`${ui.btn} ${ui.small}`} onClick={() => transform('rotateCcw')} disabled={!rune.strokes.length}>
                왼쪽 45° 회전
              </button>
              <button type="button" className={`${ui.btn} ${ui.small}`} onClick={() => transform('rotateCw')} disabled={!rune.strokes.length}>
                오른쪽 45° 회전
              </button>
              <button type="button" className={`${ui.btn} ${ui.small}`} onClick={() => transform('flipH')} disabled={!rune.strokes.length}>
                좌우 반전
              </button>
              <button type="button" className={`${ui.btn} ${ui.small}`} onClick={() => transform('flipV')} disabled={!rune.strokes.length}>
                상하 반전
              </button>
              <button type="button" className={`${ui.btn} ${ui.small}`} onClick={() => dispatch({ type: 'clear' })} disabled={!rune.strokes.length && !rune.current.length}>
                초기화
              </button>
            </div>
            <div className={ui.row}>
              <button
                type="button"
                className={`${ui.btn} ${ui.primary}`}
                disabled={!rune.strokes.length && !rune.current.length}
                onClick={() => {
                  const g = currentRune();
                  if (g) {
                    if (rune.current.length) dispatch({ type: 'endStroke' });
                    record(g);
                  }
                }}
              >
                룬 기록
              </button>
            </div>
          </>
        )}

        {kind === 'symbol' && (
          <>
            <fieldset className={styles.symbolGrid}>
              <legend className={ui.srOnly}>상징 고르기</legend>
              {SYMBOL_IDS.map((id) => (
                <label key={id} className={`${styles.symbolOpt} ${symbol === id ? styles.symbolOn : ''}`}>
                  <input type="radio" name={`${baseId}-sym`} checked={symbol === id} onChange={() => setSymbol(id)} className={styles.symbolInput} />
                  <SymbolArt id={id} className={styles.symbolArt} />
                  <span className={styles.symbolName}>{SYMBOL_LABEL[id]}</span>
                </label>
              ))}
            </fieldset>
            <div className={ui.row}>
              <button type="button" className={`${ui.btn} ${ui.primary}`} disabled={!symbol} onClick={() => symbol && record({ kind: 'symbol', id: symbol })}>
                상징 기록
              </button>
            </div>
          </>
        )}

        {kind === 'number' && (
          <div className={styles.numberRow}>
            <div className={ui.field}>
              <label htmlFor={`${baseId}-digits`} className={ui.label}>
                숫자 코드 (1~{LIMITS.numberDigits}자리)
              </label>
              <input
                id={`${baseId}-digits`}
                className={ui.input}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={LIMITS.numberDigits}
                value={digits}
                onChange={(e) => setDigits(e.target.value.replace(/[^0-9]/g, '').slice(0, LIMITS.numberDigits))}
                aria-describedby={`${baseId}-digits-hint`}
              />
              <p id={`${baseId}-digits-hint`} className={ui.hint}>
                숫자로 된 주문이에요. 다른 문자와 같은 코드는 쓸 수 없어요.
              </p>
            </div>
            <div className={styles.numberPreview}>
              {digitsValid ? <GlyphView glyph={{ kind: 'number', digits }} size={88} title={`숫자 ${digits} 미리보기`} /> : <span className={styles.empty}>미리보기</span>}
            </div>
            <div className={ui.row}>
              <button type="button" className={`${ui.btn} ${ui.primary}`} disabled={!digitsValid} onClick={() => record({ kind: 'number', digits })}>
                숫자 기록
              </button>
            </div>
          </div>
        )}

        {kind === 'combo' && (
          <div className={styles.combo}>
            <p className={ui.hint}>
              2~{LIMITS.comboParts}개의 룬·상징·숫자를 순서대로 엮어요. 룬은 ‘룬’ 탭에서 그린 모양을, 상징과 숫자는 각 탭에서 고른 값을 가져와요.
            </p>
            <ol className={styles.partList} aria-label="조합 구성">
              {parts.length === 0 && <li className={styles.empty}>아직 담긴 조각이 없어요.</li>}
              {parts.map((p, i) => (
                <li key={i} className={styles.part}>
                  <span className={styles.partNo}>{i + 1}</span>
                  <GlyphView glyph={p} size={44} />
                  <span className={styles.partDesc}>{describeGlyph(p)}</span>
                  <span className={styles.partBtns}>
                    <button type="button" className={`${ui.btn} ${ui.small} ${ui.quiet}`} onClick={() => movePart(i, -1)} disabled={i === 0} aria-label={`${i + 1}번째 조각 앞으로`}>
                      앞으로
                    </button>
                    <button type="button" className={`${ui.btn} ${ui.small} ${ui.quiet}`} onClick={() => movePart(i, 1)} disabled={i === parts.length - 1} aria-label={`${i + 1}번째 조각 뒤로`}>
                      뒤로
                    </button>
                    <button type="button" className={`${ui.btn} ${ui.small} ${ui.quiet}`} onClick={() => setParts(parts.filter((_, j) => j !== i))} aria-label={`${i + 1}번째 조각 빼기`}>
                      빼기
                    </button>
                  </span>
                </li>
              ))}
            </ol>
            <div className={styles.toolbar} role="group" aria-label="조각 추가">
              <button type="button" className={`${ui.btn} ${ui.small}`} disabled={!currentRune()} onClick={() => addPart(currentRune())}>
                그린 룬 추가
              </button>
              <button type="button" className={`${ui.btn} ${ui.small}`} disabled={!symbol} onClick={() => symbol && addPart({ kind: 'symbol', id: symbol })}>
                고른 상징 추가{symbol ? ` (${SYMBOL_LABEL[symbol]})` : ''}
              </button>
              <button type="button" className={`${ui.btn} ${ui.small}`} disabled={!digitsValid} onClick={() => addPart({ kind: 'number', digits })}>
                숫자 추가{digitsValid ? ` (${digits})` : ''}
              </button>
            </div>
            {parts.length >= 2 && (
              <div className={styles.comboPreview}>
                <GlyphView glyph={{ kind: 'combo', parts }} size={96} title="조합 미리보기" />
              </div>
            )}
            <div className={ui.row}>
              <button type="button" className={`${ui.btn} ${ui.primary}`} disabled={parts.length < 2} onClick={() => record({ kind: 'combo', parts })}>
                조합 기록
              </button>
            </div>
          </div>
        )}
      </div>

      <div aria-live="polite" className={styles.message}>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
      </div>
      {glyph && (
        <button type="button" className={`${ui.btn} ${ui.small} ${ui.quiet} ${styles.remove}`} onClick={() => { syncedSig.current = ''; onRemove(); setMessage({ tone: 'success', text: `${char}의 모양을 지웠어요.` }); }}>
          ‘{char}’의 모양 지우기
        </button>
      )}
    </div>
  );
}
