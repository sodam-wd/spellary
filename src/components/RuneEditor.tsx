import { useId, useRef, type Dispatch, type KeyboardEvent, type PointerEvent } from 'react';
import { RUNE_NODE_COUNT, RUNE_NODE_POSITIONS, type NodeIndex, type Stroke } from '../domain/types';
import type { RuneEditorAction, RuneEditorState } from '../store/runeEditor';
import { RUNE_R, runeStrokePath } from '../art/GlyphView';
import { MagicCircle, MAGIC_CIRCLE } from '../art/WorkshopTools';
import styles from './RuneEditor.module.css';

export const NODE_NAMES = ['위', '오른쪽 위', '오른쪽', '오른쪽 아래', '아래', '왼쪽 아래', '왼쪽', '왼쪽 위', '중앙'] as const;

/** Half-size of the surface in normalised node units, aligned with world's MagicCircle node ring. */
const R = MAGIC_CIRCLE.size / 2 / MAGIC_CIRCLE.r;
const toPct = (v: number) => `${((v + R) / (2 * R)) * 100}%`;
/** world's GlyphView paths live in a 100x100 cell (centre 50, node radius RUNE_R). */
const CELL_TO_UNIT = `scale(${1 / RUNE_R}) translate(-50 -50)`;
const pathFor = (stroke: readonly NodeIndex[]) => runeStrokePath(stroke);
const DOT_R = 3.6;

interface Props {
  state: RuneEditorState;
  dispatch: Dispatch<RuneEditorAction>;
  /** Accessible name of the drawing surface. */
  label: string;
  disabled?: boolean;
}

/**
 * Interactive 9-point magic circle. Pointer: tap nodes one by one (stroke stays
 * open) or drag across nodes (stroke ends on release). Keyboard: Tab/arrow keys
 * move between nodes, Enter/Space connects, Shift+Enter ends the stroke,
 * Backspace cancels the open stroke.
 */
export default function RuneEditor({ state, dispatch, label, disabled }: Props) {
  const descId = useId();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const drag = useRef<{ active: boolean; visited: Set<number>; pointerId: number }>({
    active: false,
    visited: new Set(),
    pointerId: -1,
  });

  const nearestNode = (clientX: number, clientY: number, radius: number): NodeIndex | null => {
    const el = surfaceRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 * R - R;
    const y = ((clientY - rect.top) / rect.height) * 2 * R - R;
    let best: NodeIndex | null = null;
    let bestD = radius;
    RUNE_NODE_POSITIONS.forEach((p, i) => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = i as NodeIndex;
      }
    });
    return best;
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const n = nearestNode(e.clientX, e.clientY, 0.34);
    if (n === null) return;
    e.preventDefault();
    surfaceRef.current?.setPointerCapture?.(e.pointerId);
    drag.current = { active: true, visited: new Set([n]), pointerId: e.pointerId };
    dispatch({ type: 'node', node: n });
    nodeRefs.current[n]?.focus({ preventScroll: true });
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current.active || e.pointerId !== drag.current.pointerId) return;
    const n = nearestNode(e.clientX, e.clientY, 0.24);
    if (n === null) return;
    drag.current.visited.add(n);
    dispatch({ type: 'node', node: n });
  };

  const finishDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current.active || e.pointerId !== drag.current.pointerId) return;
    const dragged = drag.current.visited.size >= 2;
    drag.current = { active: false, visited: new Set(), pointerId: -1 };
    if (dragged) dispatch({ type: 'endStroke' });
  };

  const onNodeKey = (e: KeyboardEvent<HTMLButtonElement>, n: NodeIndex) => {
    if (disabled) return;
    let target: number | null = null;
    switch (e.key) {
      case 'Enter':
        e.preventDefault();
        if (e.shiftKey) dispatch({ type: 'endStroke' });
        else dispatch({ type: 'node', node: n });
        return;
      case ' ':
        e.preventDefault();
        dispatch({ type: 'node', node: n });
        return;
      case 'Backspace':
        e.preventDefault();
        dispatch({ type: 'cancelStroke' });
        return;
      case 'ArrowRight':
      case 'ArrowDown':
        target = n === 8 ? 0 : (n + 1) % 8;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        target = n === 8 ? 7 : (n + 7) % 8;
        break;
      case 'Home':
        target = 8;
        break;
      default:
        return;
    }
    e.preventDefault();
    nodeRefs.current[target]?.focus();
  };

  const inCurrent = new Set(state.current);
  const used = new Set(state.strokes.flat());
  const lastCurrent = state.current[state.current.length - 1];
  const summary =
    state.strokes.length === 0 && state.current.length === 0
      ? '아직 그린 획이 없어요.'
      : `획 ${state.strokes.length}개${state.current.length ? `, 그리는 중인 획: ${state.current.map((n) => NODE_NAMES[n]).join(' → ')}` : ''}`;

  return (
    <div className={styles.wrap}>
      <div
        ref={surfaceRef}
        className={`${styles.surface} ${disabled ? styles.disabled : ''}`}
        role="group"
        aria-label={label}
        aria-describedby={descId}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      >
        {/* decorative magic circle (world art), kept separate from the input nodes */}
        <MagicCircle className={styles.circle} />
        <svg className={styles.svg} viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} aria-hidden="true" focusable="false">
          <g transform={CELL_TO_UNIT}>
            {state.strokes.map((s: Stroke, i) =>
              s.length === 1 ? (
                <circle key={i} className={styles.dot} cx={50 + RUNE_NODE_POSITIONS[s[0]].x * RUNE_R} cy={50 + RUNE_NODE_POSITIONS[s[0]].y * RUNE_R} r={DOT_R} />
              ) : (
                <path key={i} className={styles.stroke} d={pathFor(s)} />
              ),
            )}
            {state.current.length > 1 && <path className={styles.current} d={pathFor(state.current)} />}
            {state.current.length === 1 && (
              <circle
                className={styles.currentDot}
                cx={50 + RUNE_NODE_POSITIONS[state.current[0]].x * RUNE_R}
                cy={50 + RUNE_NODE_POSITIONS[state.current[0]].y * RUNE_R}
                r={DOT_R + 0.8}
              />
            )}
          </g>
        </svg>
        {Array.from({ length: RUNE_NODE_COUNT }, (_, i) => {
          const p = RUNE_NODE_POSITIONS[i];
          const n = i as NodeIndex;
          return (
            <button
              key={i}
              ref={(el) => {
                nodeRefs.current[i] = el;
              }}
              type="button"
              className={`${styles.node} ${inCurrent.has(n) ? styles.nodeActive : ''} ${used.has(n) ? styles.nodeUsed : ''} ${lastCurrent === n ? styles.nodeLast : ''}`}
              style={{ left: toPct(p.x), top: toPct(p.y) }}
              aria-label={`점 ${NODE_NAMES[i]}${inCurrent.has(n) ? ', 현재 획에 연결됨' : ''}`}
              aria-pressed={inCurrent.has(n)}
              disabled={disabled}
              onClick={(e) => {
                // pointer clicks are handled in onPointerDown; this path is keyboard / AT activation
                if (e.detail === 0) dispatch({ type: 'node', node: n });
              }}
              onKeyDown={(e) => onNodeKey(e, n)}
            >
              <span className={styles.nodeDot} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <p id={descId} className={styles.help}>
        점을 차례로 누르거나 끌어서 이어요. 키보드: 방향키로 점 이동, Enter·Space로 연결, Shift+Enter로 획 종료, Backspace로 그리는 획 취소.
      </p>
      <p className={styles.summary} aria-live="polite">
        {summary}
      </p>
    </div>
  );
}
