/**
 * GlyphView: draws any Glyph as ink in currentColor.
 *
 * Coordinate system for one atomic cell: 100x100, centre (50,50), and the
 * RUNE_NODE_POSITIONS unit radius maps to RUNE_R (34) units.
 * - rune: each stroke is one continuous ink path. A segment between two
 *   neighbouring ring nodes (i, i±1 mod 8) follows the ring as an arc, so
 *   moonlight-family runes read as curves; every other segment is straight.
 *   A one-node stroke is an ink dot.
 * - symbol: SymbolArt body.
 * - number: a small decorated numeric seal; the digits stay legible.
 * - combo: parts left to right in order, joined by a faint ligature dot.
 */
import type { ReactNode } from 'react';
import { RUNE_NODE_POSITIONS, type AtomicGlyph, type Glyph, type RuneGlyph, type NumberGlyph } from '../domain/types';
import { SYMBOL_BODIES } from './Symbols';
import { a11yProps, wobblyLoop, type ArtBaseProps } from './_util';

const CELL = 100;
const C = 50;
export const RUNE_R = 34;
const GAP = 18;

const pt = (i: number) => {
  const p = RUNE_NODE_POSITIONS[i] ?? RUNE_NODE_POSITIONS[8];
  return { x: C + p.x * RUNE_R, y: C + p.y * RUNE_R };
};
const r2 = (n: number) => Math.round(n * 100) / 100;

/** SVG path data for one rune stroke (exported for the editor preview). */
export function runeStrokePath(stroke: readonly number[]): string {
  if (stroke.length === 0) return '';
  const first = pt(stroke[0]);
  let d = `M${r2(first.x)},${r2(first.y)}`;
  for (let k = 1; k < stroke.length; k++) {
    const a = stroke[k - 1];
    const b = stroke[k];
    const to = pt(b);
    const ring = a < 8 && b < 8;
    const diff = (b - a + 8) % 8;
    if (ring && (diff === 1 || diff === 7)) {
      const sweep = diff === 1 ? 1 : 0; // clockwise along the ring = sweep 1 (y down)
      d += `A${RUNE_R},${RUNE_R} 0 0 ${sweep} ${r2(to.x)},${r2(to.y)}`;
    } else {
      d += `L${r2(to.x)},${r2(to.y)}`;
    }
  }
  return d;
}

function RuneBody({ glyph, guide }: { glyph: RuneGlyph; guide: boolean }) {
  return (
    <g>
      {guide &&
        RUNE_NODE_POSITIONS.map((_, i) => {
          const p = pt(i);
          return <circle key={i} cx={p.x} cy={p.y} r={1.6} fill="currentColor" opacity={0.18} />;
        })}
      <g fill="none" stroke="currentColor" strokeWidth={5.2} strokeLinecap="round" strokeLinejoin="round">
        {glyph.strokes.map((s, i) =>
          s.length === 1 ? null : <path key={i} d={runeStrokePath(s)} />,
        )}
      </g>
      {/* a thin, slightly offset second pass gives the wet-ink edge */}
      <g fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" opacity={0.35} transform="translate(0.8 -0.6)">
        {glyph.strokes.map((s, i) => (s.length === 1 ? null : <path key={i} d={runeStrokePath(s)} />))}
      </g>
      {glyph.strokes.map((s, i) => {
        if (s.length !== 1) return null;
        const p = pt(s[0]);
        return (
          <path
            key={`d${i}`}
            fill="currentColor"
            d={`M${r2(p.x)},${r2(p.y - 5)}C${r2(p.x + 3.6)},${r2(p.y - 4.8)} ${r2(p.x + 5.2)},${r2(p.y - 1.4)} ${r2(p.x + 4.8)},${r2(p.y + 1.8)}C${r2(p.x + 4.2)},${r2(p.y + 4.8)} ${r2(p.x + 0.8)},${r2(p.y + 5.6)} ${r2(p.x - 2.2)},${r2(p.y + 4.6)}C${r2(p.x - 5)},${r2(p.y + 3.4)} ${r2(p.x - 5.4)},${r2(p.y - 0.4)} ${r2(p.x - 3.6)},${r2(p.y - 3.2)}C${r2(p.x - 2.6)},${r2(p.y - 4.6)} ${r2(p.x - 1.4)},${r2(p.y - 5)} ${r2(p.x)},${r2(p.y - 5)}Z`}
          />
        );
      })}
    </g>
  );
}

function NumberBody({ glyph }: { glyph: NumberGlyph }) {
  const digits = glyph.digits.slice(0, 4);
  const n = Math.max(digits.length, 1);
  const fontSize = n === 1 ? 46 : n === 2 ? 38 : n === 3 ? 29 : 23;
  const seed = digits.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
  return (
    <g>
      {/* seal rim: hand-drawn double ring with four nib ticks */}
      <path d={wobblyLoop(C, C, 42, 42, 0.025, seed)} fill="currentColor" fillOpacity={0.08} stroke="currentColor" strokeWidth={2.6} />
      <path d={wobblyLoop(C, C, 35.5, 35.5, 0.02, seed + 3)} fill="none" stroke="currentColor" strokeWidth={1.1} opacity={0.65} />
      <g stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        <path d="M50,4.5V10M50,90V95.5M4.5,50H10M90,50H95.5" />
      </g>
      <g fill="currentColor">
        <path d="M50,13.5L51.6,16.6L50,19.7L48.4,16.6Z" />
        <path d="M50,80.3L51.6,83.4L50,86.5L48.4,83.4Z" />
      </g>
      <text
        x={C}
        y={C}
        textAnchor="middle"
        dominantBaseline="central"
        fill="currentColor"
        style={{
          fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
          fontWeight: 600,
          fontSize,
          fontVariantNumeric: 'lining-nums',
          letterSpacing: n > 2 ? '-0.02em' : '0',
        }}
      >
        {digits}
      </text>
      {/* underline flourish distinguishes the sigil from a plain numeral */}
      <path d={`M${C - 9 - n * 3},${C + fontSize * 0.5}C${C - 3},${C + fontSize * 0.5 + 3} ${C + 3},${C + fontSize * 0.5 - 2} ${C + 9 + n * 3},${C + fontSize * 0.5 + 1}`} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" opacity={0.7} />
    </g>
  );
}

function AtomicBody({ glyph, guide }: { glyph: AtomicGlyph; guide: boolean }): ReactNode {
  switch (glyph.kind) {
    case 'rune':
      return <RuneBody glyph={glyph} guide={guide} />;
    case 'symbol': {
      const body = SYMBOL_BODIES[glyph.id];
      return (
        <svg x={6} y={6} width={88} height={88} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" overflow="visible">
          {body ?? null}
        </svg>
      );
    }
    case 'number':
      return <NumberBody glyph={glyph} />;
    default:
      return null;
  }
}

export interface GlyphViewProps extends ArtBaseProps {
  glyph: Glyph;
  /** Rendered height in px (combo width grows with parts). */
  size?: number;
  /** Show faint 9-point guide dots behind runes. */
  guide?: boolean;
}

export function GlyphView({ glyph, size = 48, title, className, guide = false }: GlyphViewProps) {
  const parts: AtomicGlyph[] = glyph.kind === 'combo' ? glyph.parts : [glyph];
  const count = Math.max(parts.length, 1);
  const vbW = count * CELL + (count - 1) * GAP;
  const width = (size * vbW) / CELL;
  return (
    <svg
      viewBox={`0 0 ${vbW} ${CELL}`}
      width={width}
      height={size}
      className={className}
      data-glyph-kind={glyph.kind}
      overflow="visible"
      {...a11yProps(title)}
    >
      {title && <title>{title}</title>}
      {parts.map((p, i) => (
        <g key={i} transform={`translate(${i * (CELL + GAP)} 0)`}>
          <AtomicBody glyph={p} guide={guide} />
          {i < count - 1 && (
            <circle cx={CELL + GAP / 2} cy={C} r={2.2} fill="currentColor" opacity={0.45} />
          )}
        </g>
      ))}
    </svg>
  );
}
