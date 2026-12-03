/**
 * Rune Engine (T10): canonical signatures, validation, transforms,
 * duplicate/missing checks and family-based auto generation.
 * Pure functions only; no UI or storage dependencies.
 */

import {
  CHARS_BY_LANGUAGE,
  GEN_FAMILIES,
  LIMITS,
  SYMBOL_IDS,
  err,
  ok,
  type AtomicGlyph,
  type CharId,
  type GenFamily,
  type Glyph,
  type Language,
  type Mapping,
  type NodeIndex,
  type Result,
  type RuneEngineAPI,
  type RuneGlyph,
  type RuneTransform,
  type Stroke,
} from '../domain/types';
import { ALL_CHARS, hasOnlyKeys, isCharId, isInt, isLanguage, mulberry32, shuffled } from './util';

const CENTER = 8;
const RING = 8;

/* ------------------------------------------------------------------ */
/* Signatures                                                          */
/* ------------------------------------------------------------------ */

const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/**
 * Visible elementary segments and stand-alone dots of a rune.
 * - stroke order, direction and repeated lines are ignored
 * - a diameter (i <-> i+4) passes through the centre, so it is split into i-8 + 8-(i+4)
 * - a dot lying on any drawn segment is absorbed
 */
function runeParts(g: RuneGlyph): { edges: string[]; dots: number[] } {
  const edges = new Set<string>();
  const touched = new Set<number>();
  const dots = new Set<number>();
  for (const stroke of g.strokes) {
    let drewLine = false;
    for (let k = 1; k < stroke.length; k++) {
      const a = stroke[k - 1];
      const b = stroke[k];
      if (a === b) continue;
      drewLine = true;
      if (a < RING && b < RING && (a - b + RING) % RING === RING / 2) {
        edges.add(edgeKey(a, CENTER));
        edges.add(edgeKey(CENTER, b));
        touched.add(CENTER);
      } else {
        edges.add(edgeKey(a, b));
      }
      touched.add(a);
      touched.add(b);
    }
    if (!drewLine && stroke.length > 0) dots.add(stroke[0]);
  }
  const loose = [...dots].filter((d) => !touched.has(d)).sort((x, y) => x - y);
  return { edges: [...edges].sort(), dots: loose };
}

function atomicSignature(g: AtomicGlyph): string {
  switch (g.kind) {
    case 'rune': {
      const { edges, dots } = runeParts(g);
      return `R(${edges.join(',')};${dots.join(',')})`;
    }
    case 'symbol':
      return `S(${g.id})`;
    case 'number':
      return `N(${g.digits})`;
  }
}

/**
 * Canonical visual signature. Equal signatures = visually identical glyphs.
 * Adjacent numeric parts of a combo read as one number (combo[1,2] == number 12),
 * and a combo that collapses to a single part equals that part.
 */
export function glyphSignature(g: Glyph): string {
  if (g.kind !== 'combo') return atomicSignature(g);
  const merged: AtomicGlyph[] = [];
  for (const p of g.parts) {
    const last = merged[merged.length - 1];
    if (p.kind === 'number' && last && last.kind === 'number') {
      merged[merged.length - 1] = { kind: 'number', digits: last.digits + p.digits };
    } else {
      merged.push(p);
    }
  }
  if (merged.length === 1) return atomicSignature(merged[0]);
  return `C(${merged.map(atomicSignature).join('+')})`;
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

const invalid = (detail: string) => err<Glyph>('INVALID_GLYPH', '마법 문자 모양이 올바르지 않아요.', detail);

function cleanAtomic(v: unknown, path: string): AtomicGlyph | string {
  if (!hasOnlyKeys(v, ['kind', 'strokes', 'id', 'digits'], ['kind'])) return `${path}: not a glyph object`;
  switch (v.kind) {
    case 'rune': {
      if (!hasOnlyKeys(v, ['kind', 'strokes'])) return `${path}: rune fields`;
      const strokes = v.strokes;
      if (!Array.isArray(strokes) || strokes.length < 1 || strokes.length > LIMITS.strokesPerRune)
        return `${path}: stroke count`;
      const out: Stroke[] = [];
      for (const s of strokes) {
        if (!Array.isArray(s) || s.length < 1 || s.length > LIMITS.nodesPerStroke) return `${path}: stroke length`;
        for (const n of s) if (!isInt(n, 0, 8)) return `${path}: node index`;
        out.push(s.slice() as NodeIndex[]);
      }
      return { kind: 'rune', strokes: out };
    }
    case 'symbol': {
      if (!hasOnlyKeys(v, ['kind', 'id'])) return `${path}: symbol fields`;
      if (typeof v.id !== 'string' || !(SYMBOL_IDS as readonly string[]).includes(v.id)) return `${path}: symbol id`;
      return { kind: 'symbol', id: v.id as (typeof SYMBOL_IDS)[number] };
    }
    case 'number': {
      if (!hasOnlyKeys(v, ['kind', 'digits'])) return `${path}: number fields`;
      const re = new RegExp(`^[0-9]{1,${LIMITS.numberDigits}}$`);
      if (typeof v.digits !== 'string' || !re.test(v.digits)) return `${path}: digits`;
      return { kind: 'number', digits: v.digits };
    }
    default:
      return `${path}: kind`;
  }
}

/** Strict structural validation of untrusted input. Returns a clean copy. */
export function validateGlyph(g: unknown): Result<Glyph> {
  if (hasOnlyKeys(g, ['kind', 'parts']) && g.kind === 'combo') {
    const parts = g.parts;
    if (!Array.isArray(parts) || parts.length < 2 || parts.length > LIMITS.comboParts)
      return invalid('combo: part count');
    const clean: AtomicGlyph[] = [];
    for (let i = 0; i < parts.length; i++) {
      const p = cleanAtomic(parts[i], `combo.parts[${i}]`);
      if (typeof p === 'string') return invalid(p);
      clean.push(p);
    }
    return ok({ kind: 'combo', parts: clean });
  }
  const a = cleanAtomic(g, 'glyph');
  return typeof a === 'string' ? invalid(a) : ok(a);
}

/* ------------------------------------------------------------------ */
/* Transforms                                                          */
/* ------------------------------------------------------------------ */

const NODE_MAPS: Record<RuneTransform, (i: number) => number> = {
  rotateCw: (i) => (i + 1) % RING,
  rotateCcw: (i) => (i + RING - 1) % RING,
  flipH: (i) => (RING - i) % RING,
  flipV: (i) => (12 - i) % RING,
};

/** ±45° rotation or mirror; centre node 8 stays fixed. */
export function transformRune(g: RuneGlyph, op: RuneTransform): RuneGlyph {
  const f = NODE_MAPS[op];
  return {
    kind: 'rune',
    strokes: g.strokes.map((s) => s.map((n) => (n === CENTER ? CENTER : f(n)) as NodeIndex)),
  };
}

/* ------------------------------------------------------------------ */
/* Mapping checks                                                      */
/* ------------------------------------------------------------------ */

/** Groups of CharIds whose glyphs look identical (only groups of 2+). */
export function findDuplicates(mapping: Mapping): CharId[][] {
  const bySig = new Map<string, CharId[]>();
  for (const c of ALL_CHARS) {
    const g = mapping[c];
    if (!g) continue;
    const sig = glyphSignature(g);
    const list = bySig.get(sig);
    if (list) list.push(c);
    else bySig.set(sig, [c]);
  }
  return [...bySig.values()].filter((l) => l.length > 1);
}

export function missingChars(mapping: Mapping, languages: Language[]): CharId[] {
  const out: CharId[] = [];
  for (const l of languages) {
    if (!isLanguage(l)) continue;
    for (const c of CHARS_BY_LANGUAGE[l]) if (!mapping[c] && !out.includes(c)) out.push(c);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Generation pools (finite, deterministic)                            */
/* ------------------------------------------------------------------ */

const r = (i: number) => ((i % RING) + RING) % RING as NodeIndex;
const C = CENTER as NodeIndex;
const rune = (...strokes: number[][]): RuneGlyph => ({ kind: 'rune', strokes: strokes as Stroke[] });
const arc = (start: number, len: number): number[] => Array.from({ length: len + 1 }, (_, k) => r(start + k));
const ringNodes = (...ns: number[]) => new Set(ns.map(r));

/** Every generated rune has at least this many visible segments (arcs included). */
export const MIN_GENERATED_SEGMENTS = 3;
/** Preferred minimum visual distance (segment/dot set difference) between generated runes. */
export const PREFERRED_DISTANCE = 2;

/**
 * Moonlight: crescents and waves built from ring arcs
 * (ring-adjacent segments render as arcs).
 */
function moonlightCandidates(): RuneGlyph[] {
  const out: RuneGlyph[] = [];
  for (let i = 0; i < RING; i++) {
    // crescent: outer arc + inner bend through the centre
    for (let len = 2; len <= 5; len++) {
      out.push(rune(arc(i, len), [r(i), C, r(i + len)]));
      // crescent + a star dot outside the arc
      for (let d = len + 1; d < RING; d++) out.push(rune(arc(i, len), [r(i), C, r(i + len)], [r(i + d)]));
    }
    // waves: two separated arcs
    for (let a = 1; a <= 3; a++)
      for (let gap = 1; gap <= 3; gap++)
        for (let b = 1; b <= 3; b++) {
          if (a + b < MIN_GENERATED_SEGMENTS || a + gap + b + 1 > RING) continue;
          out.push(rune(arc(i, a), arc(i + a + gap, b)));
        }
    // moon with a ray: arc + a spoke from one of its nodes
    for (let len = 2; len <= 5; len++)
      for (let k = 0; k <= len; k++) out.push(rune(arc(i, len), [r(i + k), C]));
    // half moon: arc closed by a chord, plus centre dot
    for (let len = 2; len <= 3; len++) out.push(rune([...arc(i, len), r(i)], [C]));
    // double crescent: two arcs facing each other
    for (let len = 2; len <= 3; len++) out.push(rune(arc(i, len), arc(i + 4, len), [C]));
  }
  return out;
}

/** Starlight: angular constellations made of chords (jumps of 2 or 3), often split strokes. */
function starlightCandidates(): RuneGlyph[] {
  const out: RuneGlyph[] = [];
  const steps = [2, 3, -2, -3];
  for (let a = 0; a < RING; a++)
    for (const s1 of steps)
      for (const s2 of steps) {
        const b = r(a + s1);
        const c = r(b + s2);
        if (c === a) continue;
        for (const s3 of steps) {
          const d = r(c + s3);
          if (d === a || d === b) continue;
          out.push(rune([a, b, c, d])); // 3-chord zigzag
          out.push(rune([a, b, c], [c, d], [C])); // constellation with a centre star
        }
        // chord pair + a detached chord
        for (let e = 0; e < RING; e++)
          for (const s of [2, 3]) {
            const f = r(e + s);
            const used = ringNodes(a, b, c);
            if (used.has(r(e)) || used.has(f)) continue;
            out.push(rune([a, b, c], [r(e), f]));
          }
        // closed triangle (when it closes with a chord)
        const back = (a - c + RING) % RING;
        if (back === 2 || back === 3 || back === 5 || back === 6) out.push(rune([a, b, c, a]));
      }
  return out;
}

/** Forest: stems, leaves, branches and blossoms growing from the centre. */
function forestCandidates(): RuneGlyph[] {
  const out: RuneGlyph[] = [];
  for (let i = 0; i < RING; i++) {
    out.push(rune([C, r(i), r(i + 1)], [r(i), r(i - 1)])); // sprout: stem with two leaves
    out.push(rune([C, r(i), r(i + 1), C])); // closed leaf
    for (let k = 2; k < RING - 1; k++) {
      out.push(rune([C, r(i), r(i + 1), C], [C, r(i + k)])); // leaf + branch
      out.push(rune([C, r(i), r(i + 1)], [C, r(i + k)])); // twig + branch
      out.push(rune([C, r(i), r(i + 1)], [C, r(i + k), r(i + k + 1)])); // two twigs
      out.push(rune([C, r(i), r(i - 1)], [C, r(i + k), r(i + k + 1)])); // mirrored twigs
    }
    for (let k = 2; k <= 4; k++) out.push(rune([C, r(i), r(i + 1), C], [C, r(i + k), r(i + k + 1), C])); // blossom
  }
  for (let i = 0; i < RING; i++)
    for (let j = i + 1; j < RING; j++)
      for (let k = j + 1; k < RING; k++) {
        out.push(rune([r(i), C, r(j)], [C, r(k)])); // three branches
        for (let m = k + 1; m < RING; m++) out.push(rune([r(i), C, r(j)], [r(k), C, r(m)])); // four petals
      }
  return out;
}

/** Chaos: irregular scribbles from a fixed pool seed (the user seed only reorders). */
function chaosCandidates(): RuneGlyph[] {
  const rand = mulberry32(0x5eed_c4a0);
  const pick = () => Math.floor(rand() * 9) as NodeIndex;
  const out: RuneGlyph[] = [];
  for (let n = 0; n < 900; n++) {
    const strokes: number[][] = [];
    const count = 1 + Math.floor(rand() * 3);
    for (let s = 0; s < count; s++) {
      const len = 2 + Math.floor(rand() * 3);
      const stroke: number[] = [pick()];
      while (stroke.length < len) {
        const next = pick();
        if (next !== stroke[stroke.length - 1]) stroke.push(next);
      }
      strokes.push(stroke);
    }
    if (rand() < 0.3) strokes.push([pick()]);
    out.push(rune(...strokes));
  }
  return out;
}

export interface Candidate {
  glyph: RuneGlyph;
  sig: string;
  /** Visible elements (segments + loose dots) used for similarity checks. */
  parts: ReadonlySet<string>;
  segments: number;
}
const poolCache = new Map<GenFamily, Candidate[]>();
const POOL_BUILDERS: Record<GenFamily, () => RuneGlyph[]> = {
  moonlight: moonlightCandidates,
  starlight: starlightCandidates,
  forest: forestCandidates,
  chaos: chaosCandidates,
};

function toCandidate(glyph: RuneGlyph): Candidate {
  const { edges, dots } = runeParts(glyph);
  return {
    glyph,
    sig: glyphSignature(glyph),
    parts: new Set([...edges, ...dots.map((d) => `.${d}`)]),
    segments: edges.length,
  };
}

/** Number of visible elements present in one glyph but not the other. */
export function visualDistance(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  let d = 0;
  for (const x of a) if (!b.has(x)) d++;
  for (const x of b) if (!a.has(x)) d++;
  return d;
}

/** Unique (by signature) candidate pool of a family, each with >= 3 segments. */
export function familyPool(family: GenFamily): readonly Candidate[] {
  let pool = poolCache.get(family);
  if (!pool) {
    const seen = new Set<string>();
    pool = [];
    for (const glyph of POOL_BUILDERS[family]()) {
      const c = toCandidate(glyph);
      if (c.segments < MIN_GENERATED_SEGMENTS || seen.has(c.sig)) continue;
      seen.add(c.sig);
      pool.push(c);
    }
    poolCache.set(family, pool);
  }
  return pool;
}

function randomSeed(): number {
  const c = globalThis.crypto;
  if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0];
  return Math.floor(Math.random() * 2 ** 32);
}

const cloneRune = (g: RuneGlyph): RuneGlyph => ({ kind: 'rune', strokes: g.strokes.map((s) => s.slice()) });

/**
 * Returns the merged mapping: existing entries plus newly generated glyphs for `chars`.
 * overwrite=false keeps chars that already have a glyph. New glyphs never collide
 * with any kept glyph or with each other.
 */
export function generateMapping(
  family: GenFamily,
  chars: CharId[],
  existing: Mapping,
  opts: { overwrite: boolean; seed?: number },
): Result<Mapping> {
  if (!GEN_FAMILIES.includes(family)) return err('UNKNOWN', '알 수 없는 생성 계열이에요.', `family=${String(family)}`);
  return generateFromPool(familyPool(family), chars, existing, opts, family);
}

/** Core of generateMapping over an explicit candidate pool (exported for tests). */
export function generateFromPool(
  pool: readonly Candidate[],
  chars: CharId[],
  existing: Mapping,
  opts: { overwrite: boolean; seed?: number },
  label = 'custom',
): Result<Mapping> {
  const wanted = new Set((Array.isArray(chars) ? chars : []).filter(isCharId));
  const result: Mapping = {};
  for (const c of ALL_CHARS) {
    const g = existing?.[c];
    if (g) result[c] = g;
  }
  const targets = ALL_CHARS.filter((c) => wanted.has(c) && (opts?.overwrite || !result[c]));
  const used = new Set<string>();
  for (const c of ALL_CHARS) {
    const g = result[c];
    if (g && !targets.includes(c)) used.add(glyphSignature(g));
  }
  const seed = typeof opts?.seed === 'number' && Number.isFinite(opts.seed) ? opts.seed : randomSeed();
  const order = shuffled(pool, mulberry32(seed));
  // Kept glyphs that are runes also count for similarity.
  const chosenParts: ReadonlySet<string>[] = [];
  for (const c of ALL_CHARS) {
    const g = result[c];
    if (g && g.kind === 'rune' && !targets.includes(c)) chosenParts.push(toCandidate(g).parts);
  }
  const taken = new Set<number>();
  const pickIndex = (minDistance: number): number => {
    for (let i = 0; i < order.length; i++) {
      if (taken.has(i) || used.has(order[i].sig)) continue;
      if (minDistance > 1 && chosenParts.some((p) => visualDistance(p, order[i].parts) < minDistance)) continue;
      return i;
    }
    return -1;
  };
  for (const c of targets) {
    // Prefer glyphs that differ by 2+ elements from everything chosen; fall back to merely unique.
    let i = pickIndex(PREFERRED_DISTANCE);
    if (i < 0) i = pickIndex(1);
    if (i < 0) {
      return err(
        'GENERATION_EXHAUSTED',
        '이 계열로 만들 수 있는 문자가 부족해요. 다른 계열이나 직접 제작을 써 보세요.',
        `family=${label}`,
        { needed: targets.length, pool: order.length },
      );
    }
    const pick = order[i];
    taken.add(i);
    used.add(pick.sig);
    chosenParts.push(pick.parts);
    result[c] = cloneRune(pick.glyph);
  }
  return ok(result);
}

export const runeEngine: RuneEngineAPI = {
  glyphSignature,
  validateGlyph,
  transformRune,
  findDuplicates,
  missingChars,
  generateMapping,
};
