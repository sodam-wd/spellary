/**
 * Shared helpers for Spellary hand-made SVG art (T20, world).
 *
 * - useArtIds: collision-free gradient/filter/clip ids per component instance.
 * - a11yProps: decorative by default (aria-hidden); a title makes it role="img".
 * - wobblyLoop / smoothPath: organic, deterministic "hand drawn" outlines.
 */
import { useId } from 'react';

export interface ArtBaseProps {
  className?: string;
  /** Accessible name. Omit for decorative art (aria-hidden). */
  title?: string;
}

/** Returns `id(key)` and `url(key)` helpers scoped to this instance. */
export function useArtIds() {
  const raw = useId();
  const base = 'sp' + raw.replace(/[^A-Za-z0-9_-]/g, '');
  return {
    id: (key: string) => `${base}-${key}`,
    url: (key: string) => `url(#${base}-${key})`,
  };
}

export function a11yProps(title?: string) {
  return title
    ? ({ role: 'img', 'aria-label': title } as const)
    : ({ 'aria-hidden': true, focusable: 'false' } as const);
}

/** Deterministic pseudo random in [0,1). */
export function rand(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const f = (n: number) => Math.round(n * 100) / 100;

/** Closed Catmull-Rom spline through points, emitted as cubic Béziers. */
export function smoothLoop(pts: { x: number; y: number }[], tension = 1): string {
  const n = pts.length;
  let d = `M${f(pts[0].x)},${f(pts[0].y)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1.x + ((p2.x - p0.x) / 6) * tension;
    const c1y = p1.y + ((p2.y - p0.y) / 6) * tension;
    const c2x = p2.x - ((p3.x - p1.x) / 6) * tension;
    const c2y = p2.y - ((p3.y - p1.y) / 6) * tension;
    d += `C${f(c1x)},${f(c1y)} ${f(c2x)},${f(c2y)} ${f(p2.x)},${f(p2.y)}`;
  }
  return d + 'Z';
}

/** Open Catmull-Rom spline through points. */
export function smoothPath(pts: { x: number; y: number }[], tension = 1): string {
  const n = pts.length;
  let d = `M${f(pts[0].x)},${f(pts[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(i + 2, n - 1)];
    const c1x = p1.x + ((p2.x - p0.x) / 6) * tension;
    const c1y = p1.y + ((p2.y - p0.y) / 6) * tension;
    const c2x = p2.x - ((p3.x - p1.x) / 6) * tension;
    const c2y = p2.y - ((p3.y - p1.y) / 6) * tension;
    d += `C${f(c1x)},${f(c1y)} ${f(c2x)},${f(c2y)} ${f(p2.x)},${f(p2.y)}`;
  }
  return d;
}

/** A slightly irregular circle/ellipse, like a ring drawn by hand. */
export function wobblyLoop(
  cx: number,
  cy: number,
  rx: number,
  ry = rx,
  amp = 0.02,
  seed = 7,
  count = 14,
): string {
  const r = rand(seed);
  const pts = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + r() * 0.12;
    const k = 1 + (r() * 2 - 1) * amp;
    return { x: cx + Math.cos(a) * rx * k, y: cy + Math.sin(a) * ry * k };
  });
  return smoothLoop(pts);
}

/**
 * Four-point sparkle with concave sides; `stretch` elongates the vertical ray
 * so neighbouring sparkles never look stamped from one template.
 */
export function sparkle(cx: number, cy: number, r: number, stretch = 1.35, waist = 0.16): string {
  const v = r * stretch;
  const w = r * waist;
  return (
    `M${f(cx)},${f(cy - v)}` +
    `Q${f(cx + w)},${f(cy - w)} ${f(cx + r)},${f(cy)}` +
    `Q${f(cx + w)},${f(cy + w)} ${f(cx)},${f(cy + v)}` +
    `Q${f(cx - w)},${f(cy + w)} ${f(cx - r)},${f(cy)}` +
    `Q${f(cx - w)},${f(cy - w)} ${f(cx)},${f(cy - v)}Z`
  );
}
