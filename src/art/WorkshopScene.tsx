/**
 * A02 WorkshopScene (1280x800): the moonlit main atelier.
 *
 * Light plan (kept consistent across every object):
 *  - cool moonlight from the arched window, moon upper right of the glass,
 *    beam falling down and to the left across the desk and floor;
 *  - one warm candle on the right of the desk.
 *  Both put highlights on the right/top faces and cast shadows left.
 *
 * Composition: left wooden bookshelf (library), centre arched window
 * (decode) above the workbench with a floating magic circle, quill and ink
 * (atelier), right letter rack and side table (post).
 *
 * WORKSHOP_HOTSPOTS are percentages of the viewBox; overlay real buttons
 * in a container with aspect-ratio 1280/800.
 */
import type { ReactElement } from 'react';
import { a11yProps, sparkle, useArtIds, wobblyLoop, type ArtBaseProps } from './_util';
import s from './art.module.css';

export type WorkshopSpace = 'atelier' | 'library' | 'post' | 'decode';

export const WORKSHOP_HOTSPOTS: Record<WorkshopSpace, { x: number; y: number; w: number; h: number; label: string }> = {
  library: { x: 3, y: 15, w: 26.5, h: 69, label: '마법서 보관소 Grimoire Library' },
  decode: { x: 35.5, y: 6, w: 29, h: 35, label: '해독의 방 Decoding Chamber' },
  atelier: { x: 33, y: 42, w: 36, h: 31, label: '룬 공방 Rune Atelier' },
  post: { x: 75.5, y: 14, w: 21, h: 69, label: '달빛 우체국 Moon Post' },
};

export interface WorkshopSceneProps extends ArtBaseProps {
  /** 'meet' (default) keeps the whole room; 'slice' fills and crops. */
  fit?: 'meet' | 'slice';
}

/* ---------- bookshelf data: hand-placed, every shelf different ---------- */
const BOOK_COLORS = ['#4B3766', '#2D3F6A', '#2E5345', '#8A5470', '#5F3F33', '#6E4E3A', '#3A3358', '#7A5A4A', '#44364F'];
type ShelfItem =
  | { k: 'book'; w: number; h: number; c: number; tilt?: number; band?: 'gold' | 'none'; label?: boolean }
  | { k: 'gap'; w: number }
  | { k: 'flat'; w: number; books: { h: number; c: number; inset: number }[] }
  | { k: 'jar'; w: number }
  | { k: 'crystal'; w: number }
  | { k: 'hourglass'; w: number };

const SHELVES: { y: number; x: number; items: ShelfItem[] }[] = [
  {
    y: 238,
    x: 62,
    items: [
      { k: 'book', w: 22, h: 88, c: 0, band: 'gold' },
      { k: 'book', w: 18, h: 80, c: 4 },
      { k: 'book', w: 26, h: 94, c: 1, band: 'gold', label: true },
      { k: 'book', w: 16, h: 72, c: 7 },
      { k: 'book', w: 20, h: 84, c: 3, tilt: 14 },
      { k: 'gap', w: 26 },
      { k: 'jar', w: 40 },
      { k: 'gap', w: 12 },
      { k: 'flat', w: 70, books: [{ h: 14, c: 5, inset: 0 }, { h: 12, c: 2, inset: 6 }, { h: 10, c: 6, inset: 2 }] },
    ],
  },
  {
    y: 358,
    x: 60,
    items: [
      { k: 'flat', w: 64, books: [{ h: 16, c: 6, inset: 0 }, { h: 12, c: 3, inset: 5 }] },
      { k: 'gap', w: 8 },
      { k: 'book', w: 24, h: 96, c: 2, band: 'gold' },
      { k: 'book', w: 20, h: 90, c: 8, label: true },
      { k: 'book', w: 28, h: 100, c: 4, band: 'gold' },
      { k: 'book', w: 18, h: 82, c: 0 },
      { k: 'book', w: 22, h: 86, c: 1, tilt: -9 },
      { k: 'gap', w: 30 },
      { k: 'crystal', w: 34 },
    ],
  },
  {
    y: 478,
    x: 64,
    items: [
      { k: 'hourglass', w: 34 },
      { k: 'gap', w: 14 },
      { k: 'book', w: 30, h: 98, c: 5, band: 'gold', label: true },
      { k: 'book', w: 18, h: 78, c: 3 },
      { k: 'book', w: 22, h: 90, c: 6, band: 'gold' },
      { k: 'book', w: 16, h: 74, c: 7, tilt: 18 },
      { k: 'gap', w: 30 },
      { k: 'book', w: 24, h: 92, c: 1 },
      { k: 'book', w: 26, h: 100, c: 0, band: 'gold' },
    ],
  },
  {
    y: 598,
    x: 58,
    items: [
      { k: 'book', w: 32, h: 104, c: 4, band: 'gold' },
      { k: 'book', w: 26, h: 96, c: 2 },
      { k: 'book', w: 20, h: 88, c: 8, tilt: 7 },
      { k: 'gap', w: 22 },
      { k: 'flat', w: 82, books: [{ h: 18, c: 0, inset: 0 }, { h: 14, c: 7, inset: 8 }, { h: 14, c: 3, inset: 3 }, { h: 10, c: 5, inset: 10 }] },
      { k: 'gap', w: 10 },
      { k: 'book', w: 22, h: 90, c: 6, label: true },
      { k: 'book', w: 18, h: 80, c: 1 },
    ],
  },
];

function ShelfRow({ y, x, items, shadeUrl }: { y: number; x: number; items: ShelfItem[]; shadeUrl: string }) {
  let cursor = x;
  const out: ReactElement[] = [];
  items.forEach((it, i) => {
    if (it.k === 'gap') {
      cursor += it.w;
      return;
    }
    if (it.k === 'book') {
      const tilt = it.tilt ?? 0;
      const rad = (Math.abs(tilt) * Math.PI) / 180;
      const lean = it.h * Math.sin(rad);
      // lean right pivots on bottom-right corner; lean left on bottom-left
      const px = tilt >= 0 ? cursor + it.w : cursor + lean;
      const transform = `translate(${px} ${y}) rotate(${tilt})`;
      const rx = tilt >= 0 ? -it.w : 0;
      out.push(
        <g key={i} transform={transform}>
          <rect x={rx} y={-it.h} width={it.w} height={it.h} rx={2} fill={BOOK_COLORS[it.c]} />
          <rect x={rx} y={-it.h} width={it.w} height={it.h} rx={2} fill={shadeUrl} />
          {it.band === 'gold' && (
            <g stroke="#D9BC83" strokeOpacity={0.8} strokeWidth={1.4}>
              <path d={`M${rx + 2},${-it.h + 10}h${it.w - 4}M${rx + 2},${-it.h + 14}h${it.w - 4}M${rx + 2},${-14}h${it.w - 4}`} />
            </g>
          )}
          {it.label && <rect x={rx + 4} y={-it.h * 0.62} width={it.w - 8} height={it.h * 0.2} rx={1.5} fill="#E9DCC4" opacity={0.75} />}
        </g>,
      );
      cursor += it.w + (tilt !== 0 ? lean : 0) + 1;
      return;
    }
    if (it.k === 'flat') {
      let yy = y;
      out.push(
        <g key={i}>
          {it.books.map((b, j) => {
            yy -= b.h;
            return (
              <g key={j}>
                <rect x={cursor + b.inset} y={yy} width={it.w - b.inset - (j % 2) * 4} height={b.h} rx={2} fill={BOOK_COLORS[b.c]} />
                <rect x={cursor + b.inset} y={yy} width={it.w - b.inset - (j % 2) * 4} height={b.h} rx={2} fill="#000" opacity={0.12} />
                <path d={`M${cursor + b.inset + 2},${yy + 2}h${it.w - b.inset - 8}`} stroke="#fff" strokeOpacity={0.15} strokeWidth={1} />
                <rect x={cursor + it.w - (j % 2) * 4 - 6} y={yy + 2} width={4} height={b.h - 4} fill="#E9DCC4" opacity={0.7} />
              </g>
            );
          })}
        </g>,
      );
      cursor += it.w;
      return;
    }
    if (it.k === 'jar') {
      const cx = cursor + it.w / 2;
      out.push(
        <g key={i}>
          <path d={`M${cx - 14},${y}C${cx - 18},${y - 20} ${cx - 16},${y - 36} ${cx - 8},${y - 40}V${y - 50}H${cx + 8}V${y - 40}C${cx + 16},${y - 36} ${cx + 18},${y - 20} ${cx + 14},${y}Z`} fill="#A5C6AD" opacity={0.35} stroke="#C9DCCD" strokeOpacity={0.5} />
          <path d={`M${cx - 14},${y - 2}C${cx - 16},${y - 14} ${cx - 15},${y - 22} ${cx - 12},${y - 26}H${cx + 12}C${cx + 15},${y - 22} ${cx + 16},${y - 14} ${cx + 14},${y - 2}Z`} fill="#5E8670" opacity={0.7} />
          <rect x={cx - 10} y={y - 58} width={20} height={9} rx={2} fill="#7E5E47" />
          <path d={`M${cx + 8},${y - 34}C${cx + 12},${y - 26} ${cx + 13},${y - 16} ${cx + 11},${y - 8}`} stroke="#fff" strokeOpacity={0.5} strokeWidth={2} fill="none" strokeLinecap="round" />
        </g>,
      );
      cursor += it.w;
      return;
    }
    if (it.k === 'crystal') {
      const cx = cursor + it.w / 2;
      out.push(
        <g key={i}>
          <path d={`M${cx - 15},${y}L${cx - 12},${y - 24}L${cx - 4},${y - 52}L${cx + 4},${y - 30}L${cx + 10},${y - 44}L${cx + 15},${y - 18}L${cx + 14},${y}Z`} fill="#B49AD8" opacity={0.75} />
          <path d={`M${cx - 4},${y - 52}L${cx - 2},${y}M${cx + 10},${y - 44}L${cx + 8},${y}`} stroke="#E8DDF5" strokeOpacity={0.6} strokeWidth={1} />
          <path d={`M${cx - 4},${y - 52}L${cx + 4},${y - 30}L${cx + 1},${y}H${cx - 2}Z`} fill="#E8DDF5" opacity={0.35} />
        </g>,
      );
      cursor += it.w;
      return;
    }
    if (it.k === 'hourglass') {
      const cx = cursor + it.w / 2;
      out.push(
        <g key={i}>
          <rect x={cx - 15} y={y - 6} width={30} height={6} rx={1.5} fill="#6E4E3A" />
          <rect x={cx - 15} y={y - 64} width={30} height={6} rx={1.5} fill="#6E4E3A" />
          <path d={`M${cx - 11},${y - 58}C${cx - 11},${y - 44} ${cx - 2},${y - 40} ${cx - 2},${y - 35}C${cx - 2},${y - 30} ${cx - 11},${y - 26} ${cx - 11},${y - 6}H${cx + 11}C${cx + 11},${y - 26} ${cx + 2},${y - 30} ${cx + 2},${y - 35}C${cx + 2},${y - 40} ${cx + 11},${y - 44} ${cx + 11},${y - 58}Z`} fill="#E8DDF5" opacity={0.25} stroke="#D8CBEA" strokeOpacity={0.5} />
          <path d={`M${cx - 9},${y - 6}C${cx - 8},${y - 14} ${cx - 3},${y - 18} ${cx},${y - 19}C${cx + 3},${y - 18} ${cx + 8},${y - 14} ${cx + 9},${y - 6}Z`} fill="#D9BC83" opacity={0.85} />
          <path d={`M${cx},${y - 34}V${y - 20}`} stroke="#D9BC83" strokeWidth={1} opacity={0.8} />
          <path d={`M${cx - 13},${y - 58}V${y - 6}M${cx + 13},${y - 58}V${y - 6}`} stroke="#59404B" strokeWidth={2} />
        </g>,
      );
      cursor += it.w;
    }
  });
  return <g>{out}</g>;
}

const WINDOW_OUTER = 'M450,488L450,238C450,128 538,54 640,46C742,54 830,128 830,238L830,488Z';
const WINDOW_GLASS = 'M484,472L484,242C484,148 556,86 640,80C724,86 796,148 796,242L796,472Z';

export function WorkshopScene({ className, title, fit = 'meet' }: WorkshopSceneProps) {
  const { id, url } = useArtIds();
  return (
    <svg
      viewBox="0 0 1280 800"
      className={className}
      preserveAspectRatio={fit === 'slice' ? 'xMidYMid slice' : 'xMidYMid meet'}
      {...a11yProps(title)}
    >
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={id('wall')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#17182E" />
          <stop offset="0.55" stopColor="#251F3A" />
          <stop offset="1" stopColor="#302640" />
        </linearGradient>
        <radialGradient id={id('wallLight')} cx="0.5" cy="0.3" r="0.5">
          <stop offset="0" stopColor="#B49AD8" stopOpacity="0.16" />
          <stop offset="1" stopColor="#B49AD8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1E2550" />
          <stop offset="0.6" stopColor="#3A3970" />
          <stop offset="1" stopColor="#6D5B92" />
        </linearGradient>
        <radialGradient id={id('moonHalo')}>
          <stop offset="0.35" stopColor="#E8DDF5" stopOpacity="0.32" />
          <stop offset="1" stopColor="#E8DDF5" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('moon')} cx="0.62" cy="0.36" r="0.7">
          <stop offset="0" stopColor="#FFFBF2" />
          <stop offset="0.6" stopColor="#F1E8DA" />
          <stop offset="1" stopColor="#CFC1DF" />
        </radialGradient>
        <linearGradient id={id('wood')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3F2C36" />
          <stop offset="0.6" stopColor="#59404B" />
          <stop offset="1" stopColor="#6E5260" />
        </linearGradient>
        <linearGradient id={id('woodV')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6E5260" />
          <stop offset="1" stopColor="#4A3440" />
        </linearGradient>
        <linearGradient id={id('floor')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2A1F2C" />
          <stop offset="1" stopColor="#3B2A36" />
        </linearGradient>
        <linearGradient id={id('bookShade')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.35" />
          <stop offset="0.3" stopColor="#000" stopOpacity="0.05" />
          <stop offset="0.75" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="1" stopColor="#000" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={id('beam')} x1="0.6" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#D8CBEA" stopOpacity="0.16" />
          <stop offset="1" stopColor="#D8CBEA" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('candle')}>
          <stop offset="0" stopColor="#F3D9A0" stopOpacity="0.3" />
          <stop offset="0.5" stopColor="#E9B98A" stopOpacity="0.08" />
          <stop offset="1" stopColor="#E9B98A" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('circleGlow')}>
          <stop offset="0.5" stopColor="#B49AD8" stopOpacity="0.14" />
          <stop offset="1" stopColor="#B49AD8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('vignette')} cx="0.5" cy="0.45" r="0.75">
          <stop offset="0.6" stopColor="#0D0E1C" stopOpacity="0" />
          <stop offset="1" stopColor="#0D0E1C" stopOpacity="0.55" />
        </radialGradient>
        <linearGradient id={id('gold')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F4E5BC" />
          <stop offset="0.5" stopColor="#D9BC83" />
          <stop offset="1" stopColor="#8C6D3E" />
        </linearGradient>
        <filter id={id('plaster')} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85 0.55" numOctaves="2" seed="4" />
          <feColorMatrix values="0 0 0 0 0.86  0 0 0 0 0.8  0 0 0 0 0.95  0 0 0 0.11 0" />
        </filter>
        <filter id={id('grain')} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006 0.2" numOctaves="2" seed="9" />
          <feColorMatrix values="0 0 0 0 0.1  0 0 0 0 0.05  0 0 0 0 0.08  0 0 0 0.35 0" />
        </filter>
        <clipPath id={id('glass')}>
          <path d={WINDOW_GLASS} />
        </clipPath>
        <clipPath id={id('floorClip')}>
          <rect x="0" y="660" width="1280" height="140" />
        </clipPath>
      </defs>

      {/* ================= wall ================= */}
      <rect width="1280" height="800" fill={url('wall')} />
      <rect width="1280" height="660" filter={url('plaster')} />
      <ellipse cx="640" cy="260" rx="560" ry="360" fill={url('wallLight')} />
      {/* faint cracks and patches in the plaster */}
      <g fill="none" stroke="#0F0F20" strokeOpacity={0.35} strokeWidth={1.2} strokeLinecap="round">
        <path d="M410,120C418,134 414,146 424,160C430,168 428,178 434,186" />
        <path d="M916,560C930,552 938,556 950,546" />
        <path d="M1240,80C1232,96 1238,110 1228,124" />
      </g>

      {/* ceiling beam */}
      <path d="M0,0H1280V30C1100,34 900,38 640,38C380,38 180,34 0,30Z" fill={url('woodV')} />
      <path d="M0,30C180,34 380,38 640,38C900,38 1100,34 1280,30" fill="none" stroke="#1A1220" strokeWidth={3} />
      <path d="M0,12C200,16 420,10 640,14C860,18 1060,12 1280,15M0,22C260,24 500,20 760,24C980,27 1140,22 1280,24" fill="none" stroke="#3B2833" strokeOpacity={0.7} strokeWidth={1} />
      {/* hanging dried herbs from the beam (left of window) */}
      <g>
        <path d="M418,36V70" stroke="#B5A07A" strokeWidth={1.2} />
        <path d="M410,70C412,92 404,110 400,130M418,72C418,96 420,116 416,138M426,70C428,92 436,108 438,126" fill="none" stroke="#7E9C86" strokeWidth={2} strokeLinecap="round" />
        <g fill="#A5C6AD" opacity={0.75}>
          <path d="M404,96C396,94 392,100 394,104C400,104 404,100 404,96ZM420,104C428,100 432,106 430,110C424,110 420,108 420,104ZM432,96C440,96 442,102 438,104C434,104 432,100 432,96ZM410,118C402,118 400,124 404,126C410,126 412,122 410,118Z" />
        </g>
        <g fill="#D9A9C4">
          <circle cx="400" cy="131" r="3" />
          <circle cx="416" cy="139" r="3.4" />
          <circle cx="438" cy="127" r="2.6" />
        </g>
        <path d="M408,70C412,66 424,66 428,70" fill="none" stroke="#D9A9C4" strokeWidth={3} strokeLinecap="round" />
      </g>

      {/* ================= arched window (decode) ================= */}
      {/* stone surround with irregular voussoirs */}
      <path d="M432,494L432,238C432,116 526,32 640,26C754,32 848,116 848,238L848,494Z" fill="#3A3150" />
      <g fill="none" stroke="#221C33" strokeWidth={2} strokeLinejoin="round">
        <path d="M432,238H450M432,300H450M432,368H450M432,432H450M830,250H848M830,320H848M830,382H848M830,446H848" />
        <path d="M454,170L434,160M486,112L470,94M540,72L530,48M600,52L596,28M680,52L686,28M742,74L756,50M792,112L812,96M826,170L846,164" />
      </g>
      <path d={WINDOW_OUTER} fill="#2A2238" />
      <g clipPath={url('glass')}>
        <rect x="480" y="76" width="320" height="400" fill={url('sky')} />
        <circle cx="716" cy="176" r="110" fill={url('moonHalo')} />
        <path d={wobblyLoop(716, 176, 44, 44, 0.006, 21, 14)} fill={url('moon')} />
        <g fill="#B9A9CF" opacity={0.3}>
          <path d="M698,160C704,154 714,156 716,163C718,170 710,175 703,173C696,171 694,165 698,160Z" />
          <path d="M724,188C729,185 736,187 737,193C738,198 732,202 727,200C722,198 720,192 724,188Z" />
        </g>
        {/* a few stars, all different */}
        <g fill="#F1E6CC">
          <path className={s.twinkle} d={sparkle(548, 148, 5, 1.45)} />
          <path className={s.twinkle} d={sparkle(612, 116, 3.2, 1.3)} />
          <path className={s.twinkle} d={sparkle(770, 270, 3.8, 1.4)} />
          <circle cx="580" cy="210" r="1.4" opacity={0.7} />
          <circle cx="660" cy="96" r="1.1" opacity={0.6} />
          <circle cx="526" cy="250" r="1" opacity={0.5} />
          <circle cx="760" cy="112" r="1.2" opacity={0.6} />
          <circle cx="634" cy="232" r="0.9" opacity={0.5} />
        </g>
        {/* wisp of cloud crossing under the moon */}
        <path d="M640,226C660,214 690,216 702,224C716,214 748,216 760,228C774,226 790,232 800,240C760,244 690,242 640,236C620,236 612,230 640,226Z" fill="#4A4277" opacity={0.85} />
        <path d="M702,224C716,214 748,216 760,228" fill="none" stroke="#D8CBEA" strokeOpacity={0.45} strokeWidth={1.4} />
        {/* distant hills, forest and a lone tower */}
        <path d="M480,402C530,380 580,376 630,388C680,400 720,372 800,384V480H480Z" fill="#2B2850" />
        <path d="M726,384V334L734,322L742,334V382Z" fill="#221F40" />
        <rect x="732" y="344" width="4" height="7" rx="1" fill="#E9C98E" opacity={0.85} />
        <path d="M480,432C492,420 500,426 508,414C516,424 524,418 532,410C540,422 552,416 560,424C572,412 584,420 596,414C608,424 620,418 632,426C648,414 662,424 676,418C690,426 704,416 718,424C734,414 750,424 764,418C778,426 790,420 800,424V480H480Z" fill="#1C1B37" />
        {/* glass sheen, upper right panes */}
        <path d="M760,150L790,190M740,320L778,370" stroke="#E8DDF5" strokeOpacity={0.06} strokeWidth={10} strokeLinecap="round" />
      </g>
      {/* mullions and tracery: wood, lit on the right edge */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={WINDOW_GLASS} stroke="#4A3440" strokeWidth={10} />
        <path d="M640,82V472M484,300H796" stroke="#4A3440" strokeWidth={8} />
        {/* small rosette where the mullion meets the arch */}
        <path d={wobblyLoop(640, 150, 22, 22, 0.01, 61, 10)} stroke="#4A3440" strokeWidth={5} />
        <path d="M644,84V470M488,304H792" stroke="#8C6E7C" strokeOpacity={0.5} strokeWidth={1.5} />
      </g>
      {/* sill */}
      <path d="M424,472H856L874,500C700,506 580,506 406,500Z" fill="#59404B" />
      <path d="M424,472H856" stroke="#8C6E7C" strokeWidth={2} />
      <path d="M406,500C580,506 700,506 874,500" fill="none" stroke="#1F1520" strokeWidth={3} />
      {/* small moonflower pot on the sill */}
      <g>
        <path d="M770,474C770,466 772,458 776,454H800C804,458 806,466 806,474Z" fill="#8E5A58" />
        <path d="M774,454H802" stroke="#B07A72" strokeWidth={3} strokeLinecap="round" />
        <path d="M786,452C784,436 790,424 802,418M788,452C780,440 770,436 762,438" fill="none" stroke="#5E8670" strokeWidth={2} strokeLinecap="round" />
        <path d="M802,418C798,410 802,402 810,402C812,410 808,416 802,418Z" fill="#E8DDF5" />
        <path d="M762,438C756,432 758,424 764,422C768,428 768,434 762,438Z" fill="#A5C6AD" />
        <circle cx="806" cy="408" r="1.8" fill="#D9BC83" />
      </g>

      {/* ================= floor ================= */}
      <rect y="660" width="1280" height="140" fill={url('floor')} />
      <rect y="660" width="1280" height="140" filter={url('grain')} />
      <g clipPath={url('floorClip')} stroke="#1A1220" strokeOpacity={0.6} strokeWidth={1.4}>
        {[-640, -420, -220, -40, 130, 300, 470, 640, 810, 980, 1150, 1330, 1520, 1720, 1940].map((x) => (
          <path key={x} d={`M${640 + (x - 640) * 0.42},660L${x},800`} />
        ))}
        <path d="M0,706H1280M0,758H1280" strokeOpacity={0.35} />
      </g>
      {/* baseboard */}
      <path d="M0,646H1280V664H0Z" fill="#3F2C36" />
      <path d="M0,647H1280" stroke="#6E5260" strokeWidth={1.5} />
      {/* moonlight pool on the floor */}
      <path d="M420,690C520,676 760,676 880,690C840,740 560,760 380,742C360,720 380,700 420,690Z" fill="#D8CBEA" opacity={0.06} />
      {/* rug */}
      <path d={wobblyLoop(630, 736, 340, 46, 0.01, 31, 16)} fill="#4A2F45" />
      <path d={wobblyLoop(630, 736, 318, 38, 0.012, 32, 16)} fill="none" stroke="#D9A9C4" strokeOpacity={0.4} strokeWidth={2} strokeDasharray="10 6" />
      <path d={wobblyLoop(630, 736, 250, 24, 0.014, 33, 14)} fill="none" stroke="#D9BC83" strokeOpacity={0.3} strokeWidth={1.4} />

      {/* ================= left bookshelf (library) ================= */}
      <g>
        <path d="M34,676L40,140C40,124 54,112 70,110C140,100 270,100 340,110C356,112 370,124 370,140L376,676Z" fill="#211722" />
        {/* back panel boards */}
        <g stroke="#140D16" strokeWidth={1.4} opacity={0.8}>
          <path d="M120,126V640M204,122V640M290,126V640" />
        </g>
        {/* crown with a carved curve, heavier on the left */}
        <path d="M22,128C26,104 60,88 110,86C160,80 196,96 206,90C232,78 300,80 344,92C370,100 384,114 386,134H22Z" fill={url('woodV')} />
        <path d="M30,126C40,108 80,98 120,98M206,96C240,88 300,90 340,100" fill="none" stroke="#8C6E7C" strokeOpacity={0.6} strokeWidth={1.6} />
        <path d="M184,92C192,82 204,82 210,90C204,92 196,94 184,92Z" fill="#D9BC83" opacity={0.7} />
        {/* side boards with grain */}
        <path d="M30,128H58V680H28Z" fill={url('wood')} />
        <path d="M352,128H382L386,680H354Z" fill={url('wood')} />
        <g fill="none" stroke="#2C1F27" strokeOpacity={0.6} strokeWidth={1}>
          <path d="M38,150C42,220 36,300 42,380C46,450 38,540 42,660" />
          <path d="M48,170C52,230 46,320 50,400C52,470 48,560 50,650" />
          <path d="M362,140C366,230 360,320 366,420C370,520 362,600 368,670" />
          <path d="M374,170C376,260 372,360 376,460C378,540 374,610 378,660" />
          <path d="M44,300C47,306 47,314 44,318C41,314 41,306 44,300Z" />
        </g>
        <path d="M380,130L384,678" stroke="#8C6E7C" strokeOpacity={0.55} strokeWidth={1.4} />
        {/* shelves */}
        {SHELVES.map((sh) => (
          <g key={sh.y}>
            <path d={`M58,${sh.y}H352V${sh.y + 14}H58Z`} fill={url('woodV')} />
            <path d={`M58,${sh.y + 14}H352`} stroke="#140D16" strokeWidth={2} />
            <path d={`M58,${sh.y + 1}H352`} stroke="#8C6E7C" strokeOpacity={0.5} strokeWidth={1} />
            <path d={`M58,${sh.y + 16}H352V${sh.y + 30}H58Z`} fill="#000" opacity={0.18} />
          </g>
        ))}
        {SHELVES.map((sh) => (
          <ShelfRow key={`r${sh.y}`} y={sh.y} x={sh.x} items={sh.items} shadeUrl={url('bookShade')} />
        ))}
        {/* plinth */}
        <path d="M22,664H388V690C260,694 150,694 22,690Z" fill="#3F2C36" />
        <path d="M22,664H388" stroke="#8C6E7C" strokeOpacity={0.6} strokeWidth={1.5} />
        {/* ivy trailing from the top over the left edge */}
        <g>
          <path d="M70,84C76,72 94,66 106,70C114,58 134,58 140,70" fill="#4E705D" />
          <path d="M60,92C52,130 60,170 48,210C40,240 46,270 40,300" fill="none" stroke="#5E8670" strokeWidth={2} strokeLinecap="round" />
          <path d="M96,90C102,120 94,140 100,170" fill="none" stroke="#5E8670" strokeWidth={1.6} strokeLinecap="round" />
          <g fill="#A5C6AD" stroke="#4E705D" strokeWidth={0.7}>
            <path d="M60,100C50,98 46,108 52,112C58,112 62,106 60,100Z" />
            <path d="M56,136C66,132 72,140 66,146C60,146 56,142 56,136Z" />
            <path d="M52,172C42,170 38,180 44,184C50,184 54,178 52,172Z" />
            <path d="M48,214C58,212 62,220 56,224C50,224 46,220 48,214Z" />
            <path d="M44,256C34,256 32,264 38,268C44,266 46,262 44,256Z" />
            <path d="M40,296C48,296 50,304 44,306C38,304 38,300 40,296Z" />
            <path d="M100,118C108,116 112,124 106,128C100,128 98,122 100,118Z" />
            <path d="M98,152C90,150 86,158 92,162C98,162 100,156 98,152Z" />
            <path d="M80,74C86,66 98,66 100,74C94,80 86,80 80,74Z" />
            <path d="M120,66C126,58 136,60 138,66C132,72 124,72 120,66Z" />
          </g>
        </g>
        {/* little candle stub on top of the shelf, unlit */}
        <g>
          <path d="M300,96V74C304,72 312,72 316,74V96Z" fill="#E9DCC4" />
          <path d="M300,76C300,82 303,84 303,88" fill="none" stroke="#FBF4E6" strokeWidth={2} strokeLinecap="round" />
          <path d="M308,72V66" stroke="#2A2238" strokeWidth={1.4} />
          <ellipse cx="308" cy="97" rx="14" ry="3" fill="#B89A62" />
        </g>
      </g>

      {/* ================= right: letter rack & side table (post) ================= */}
      <g>
        {/* framed constellation map, hung slightly crooked */}
        <g transform="rotate(2.5 1092 168)">
          <path d="M1092,92L1072,112" stroke="#B5A07A" strokeWidth={1} />
          <path d="M1092,92L1112,112" stroke="#B5A07A" strokeWidth={1} />
          <rect x="1030" y="112" width="124" height="104" rx="3" fill="#59404B" />
          <rect x="1040" y="122" width="104" height="84" fill="#1E2550" />
          <path d="M1052,192L1072,170L1090,178L1108,148L1132,140M1108,148L1122,186" fill="none" stroke="#B49AD8" strokeOpacity={0.55} strokeWidth={0.9} strokeDasharray="2 3" />
          <g fill="#F1E6CC">
            <path d={sparkle(1108, 148, 3.6, 1.4)} />
            <path d={sparkle(1132, 140, 2.4, 1.3)} />
            <circle cx="1052" cy="192" r="1.6" />
            <circle cx="1072" cy="170" r="1.3" />
            <circle cx="1090" cy="178" r="1.5" />
            <circle cx="1122" cy="186" r="1.2" />
          </g>
          <path d="M1030,112H1154" stroke="#8C6E7C" strokeWidth={1.4} />
        </g>
        {/* rack board */}
        <path d="M980,262C1050,256 1140,256 1218,262L1214,520C1140,526 1050,526 984,520Z" fill="#3F2C36" />
        <path d="M986,268C1050,262 1140,262 1212,268L1209,514C1140,519 1050,519 989,514Z" fill={url('wood')} />
        <g fill="none" stroke="#2C1F27" strokeOpacity={0.55} strokeWidth={1}>
          <path d="M992,300C1060,296 1140,302 1206,298M994,360C1070,354 1130,362 1206,356M992,430C1050,426 1140,434 1206,428M996,486C1060,482 1140,490 1206,484" />
        </g>
        <path d="M1212,268L1209,514" stroke="#8C6E7C" strokeOpacity={0.6} strokeWidth={1.6} />
        {/* pocket strip across the rack */}
        <path d="M984,396C1060,390 1140,390 1214,396V440C1140,436 1060,436 984,440Z" fill="#59404B" />
        <path d="M984,396C1060,390 1140,390 1214,396" stroke="#8C6E7C" strokeWidth={1.4} fill="none" />
        {/* envelopes tucked behind the strip, each at its own angle */}
        <g transform="rotate(-8 1040 360)">
          <path d="M1000,320H1084V410H1000Z" fill="#E9DCC4" />
          <path d="M1000,320L1042,356L1084,320" fill="none" stroke="#C9B08A" strokeWidth={1.2} />
        </g>
        <g transform="rotate(5 1130 350)">
          <path d="M1086,298H1182V408H1086Z" fill="#B49AD8" />
          <path d="M1086,298L1134,346L1182,298Z" fill="#A287CB" />
          <path d="M1086,298L1134,346L1182,298" fill="none" stroke="#7C5FA6" strokeWidth={1} />
          <path d="M1112,320C1120,326 1126,336 1130,346M1156,318C1148,326 1140,336 1136,346" fill="none" stroke="#D9A9C4" strokeWidth={3} strokeLinecap="round" />
          <path d="M1134,356C1127,351 1123,347 1123.6,343C1124,340 1126.4,338.6 1128.8,339C1130.6,339.2 1132,340.4 1134,342.6C1136,340.4 1137.4,339.2 1139.2,339C1141.6,338.6 1144,340 1144.4,343C1145,347 1141,351 1134,356Z" fill={url('gold')} />
        </g>
        <g transform="rotate(-3 1120 470)">
          <path d="M1060,444H1180V506H1060Z" fill="#E7C3D3" />
          <path d="M1060,444L1120,476L1180,444" fill="none" stroke="#C48FAB" strokeWidth={1.2} />
          <circle cx="1120" cy="478" r="8" fill="#C97A8C" />
        </g>
        <path d="M996,450H1050V500H996Z" fill="#F8EEDB" transform="rotate(6 1023 475)" />
        <path d="M1004,462H1040M1004,472H1036M1004,482H1030" stroke="#B5A07A" strokeWidth={1} transform="rotate(6 1023 475)" />
        {/* brass hooks with a hanging dried rose */}
        <g>
          <path d="M1010,282C1010,274 1018,272 1020,278" fill="none" stroke={url('gold')} strokeWidth={2.4} strokeLinecap="round" />
          <path d="M1015,282C1012,300 1018,318 1012,334" fill="none" stroke="#7E9C86" strokeWidth={1.6} />
          <path d="M1012,334C1004,338 1004,350 1012,352C1020,350 1022,340 1012,334Z" fill="#C97A8C" />
          <path d="M1015,300C1022,298 1026,304 1022,308C1018,308 1016,304 1015,300Z" fill="#A5C6AD" />
        </g>

        {/* side table */}
        <path d="M984,566C1040,558 1160,558 1224,566C1228,572 1226,578 1220,582C1160,588 1040,588 990,582C984,578 982,572 984,566Z" fill="#59404B" />
        <path d="M986,566C1040,559 1160,559 1222,566" fill="none" stroke="#8C6E7C" strokeWidth={1.6} />
        <path d="M1004,582L1000,700M1206,582L1212,700M1100,586V694" stroke="#3F2C36" strokeWidth={10} strokeLinecap="round" />
        <path d="M1209,584L1215,698" stroke="#6E5260" strokeWidth={2} />
        <path d="M1002,660C1060,654 1150,654 1210,660" fill="none" stroke="#3F2C36" strokeWidth={6} />
        {/* letter stack tied with pink ribbon */}
        <g>
          <path d="M1010,560L1014,546H1104L1108,560Z" fill="#E9DCC4" />
          <path d="M1014,546L1018,534H1100L1104,546Z" fill="#F8EEDB" />
          <path d="M1018,534L1024,524H1094L1100,534Z" fill="#E2D2F0" />
          <path d="M1060,524V560" stroke="#D9A9C4" strokeWidth={4} />
          <path d="M1060,526C1050,514 1040,516 1044,524C1048,530 1056,528 1060,526ZM1060,526C1070,512 1082,516 1078,524C1074,530 1066,528 1060,526Z" fill="#D9A9C4" stroke="#B5809D" strokeWidth={0.8} />
        </g>
        {/* potted plant on the table, leaning toward the window */}
        <g>
          <path d="M1150,562C1146,546 1148,534 1152,528H1196C1200,534 1202,546 1198,562Z" fill="#8E5A58" />
          <path d="M1148,528H1200" stroke="#B07A72" strokeWidth={4} strokeLinecap="round" />
          <path d="M1176,526C1172,496 1160,470 1136,452M1176,526C1180,500 1194,482 1214,474M1172,526C1166,508 1152,498 1140,496" fill="none" stroke="#5E8670" strokeWidth={2.2} strokeLinecap="round" />
          <g fill="#A5C6AD" stroke="#4E705D" strokeWidth={0.8}>
            <path d="M1136,452C1122,450 1116,438 1120,430C1132,432 1138,442 1136,452Z" />
            <path d="M1150,470C1138,474 1128,468 1126,460C1138,456 1148,462 1150,470Z" />
            <path d="M1214,474C1222,462 1236,460 1242,466C1236,476 1224,480 1214,474Z" />
            <path d="M1196,486C1200,474 1210,470 1218,472C1214,482 1206,488 1196,486Z" />
            <path d="M1140,496C1128,494 1122,486 1124,478C1134,480 1140,488 1140,496Z" />
          </g>
        </g>
      </g>

      {/* ================= workbench (atelier) ================= */}
      <g>
        {/* shadow on the floor, pushed left */}
        <path d={wobblyLoop(600, 706, 330, 18, 0.02, 41, 12)} fill="#0D0E1C" opacity={0.45} />
        {/* legs, turned */}
        {[372, 896].map((x) => (
          <g key={x}>
            <path d={`M${x - 10},574H${x + 12}L${x + 9},604C${x + 14},612 ${x + 14},622 ${x + 8},630L${x + 6},700H${x - 5}L${x - 7},630C${x - 13},622 ${x - 13},612 ${x - 7},604Z`} fill={url('wood')} />
            <path d={`M${x + 8},580L${x + 6},700`} stroke="#8C6E7C" strokeOpacity={0.5} strokeWidth={1.4} />
          </g>
        ))}
        {/* apron with drawer */}
        <path d="M350,540H930V578C740,582 540,582 350,578Z" fill={url('wood')} />
        <rect x="350" y="540" width="580" height="40" filter={url('grain')} />
        <path d="M560,548H720V572H560Z" fill="none" stroke="#2C1F27" strokeWidth={1.6} />
        <circle cx="640" cy="560" r="4" fill={url('gold')} />
        {/* top, slightly worn toward the front edge */}
        <path d="M392,504C560,500 720,500 888,504L934,540C740,544 540,544 346,540Z" fill="#6E5260" />
        <path d="M392,504C560,500 720,500 888,504L934,540C740,544 540,544 346,540Z" filter={url('grain')} />
        <path d="M346,540C540,544 740,544 934,540" fill="none" stroke="#9B7E8B" strokeWidth={2} />
        <path d="M888,504L934,540" stroke="#9B7E8B" strokeOpacity={0.7} strokeWidth={1.5} />
        {/* moonlight on the desk top (cool wash from above-right) */}
        <path d="M520,502C600,500 720,500 820,503L842,540C740,543 600,543 500,541Z" fill="#D8CBEA" opacity={0.1} />

        {/* parchment under the circle */}
        <path d="M548,516C600,512 690,512 742,516L752,534C690,537 600,537 538,534Z" fill="#F8EEDB" opacity={0.92} />
        <path d="M600,524C620,520 660,520 680,524" fill="none" stroke="#B49AD8" strokeOpacity={0.6} strokeWidth={1.2} />

        {/* open book, left of centre */}
        <g>
          <path d="M412,530L420,512C440,506 466,506 484,512C502,506 528,506 548,512L554,530C534,526 506,526 484,532C462,526 432,526 412,530Z" fill="#4B3766" />
          <path d="M418,526L426,510C444,504 468,505 484,510V528C466,522 440,522 418,526Z" fill="#F8EEDB" />
          <path d="M484,510C500,505 526,504 544,510L550,526C530,522 502,522 484,528Z" fill="#FBF3E4" />
          <path d="M484,510V528" stroke="#B39C76" strokeWidth={1} />
          <path d="M436,514C448,511 462,511 474,514M438,518C450,515 462,515 472,518M494,514C508,511 522,511 534,514" stroke="#8C7A92" strokeOpacity={0.6} strokeWidth={1} fill="none" />
          <path d="M488,528C489,536 486,542 488,548L491,544L494,548C493,540 494,534 493,528Z" fill="#D9A9C4" />
        </g>

        {/* ink bottle and quill */}
        <g>
          <ellipse cx="588" cy="530" rx="20" ry="4" fill="#0D0E1C" opacity={0.4} />
          <path d="M580,500V494H596V500C606,504 610,512 610,520C610,528 602,532 588,532C574,532 566,528 566,520C566,512 570,504 580,500Z" fill="#2B2342" stroke="#0F0E1E" />
          <path d="M600,506C606,510 608,516 607,522" fill="none" stroke="#E8DDF5" strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
          <path d="M578,494V486H598V494Z" fill="#9B7656" />
          <path d="M572,514C580,510 596,510 604,514L603,524C595,521 581,521 573,524Z" fill="#F8EEDB" opacity={0.85} />
          {/* quill rising out of the ink, leaning left away from the circle */}
          <g transform="translate(1180 0) scale(-1 1)">
          <path d="M590,494C600,450 620,410 660,372" fill="none" stroke="#EADBBF" strokeWidth={2} strokeLinecap="round" />
          <path d="M664,368C640,378 618,400 606,430C602,440 600,452 600,460C612,448 624,434 632,420L628,418L638,412C648,396 658,382 664,368Z" fill="#F1E6D2" />
          <path d="M664,368C658,382 648,396 638,412M632,420C624,434 612,448 600,460" fill="none" stroke="#B49AD8" strokeOpacity={0.5} strokeWidth={1} />
          </g>
        </g>

        {/* brass candle holder and candle, right of centre */}
        <g>
          <ellipse cx="836" cy="532" rx="34" ry="6" fill="#0D0E1C" opacity={0.45} />
          <path d="M806,526C806,520 822,516 840,516C858,516 872,520 872,526C872,532 858,536 840,536C822,536 806,532 806,526Z" fill={url('gold')} />
          <path d="M870,524C880,522 886,516 884,510" fill="none" stroke="#B89A62" strokeWidth={3} strokeLinecap="round" />
          <path d="M828,520V452C832,449 840,448 846,450C850,448 852,449 854,451V520C846,523 836,523 828,520Z" fill="#F8EEDB" />
          <path d="M828,456C828,466 832,468 832,478C832,484 836,484 836,478C836,468 838,462 840,452Z" fill="#FBF4E6" />
          <path d="M854,452C856,470 862,486 864,500" fill="none" stroke="#F3E9D6" strokeWidth={4} strokeLinecap="round" />
          <path d="M828,460V520" stroke="#CDB894" strokeWidth={3} opacity={0.6} />
          <path d="M841,450C840,446 842,443 840,440" fill="none" stroke="#2A2238" strokeWidth={1.6} />
          <g className={s.flicker}>
            <path d="M840,442C833,438 832,430 835,422C837,416 839,410 840,404C842,412 847,418 847,426C848,434 845,440 840,442Z" fill="#F2CF8A" />
            <path d="M840,439C837,436 837,430 838,426C839,422 840,418 840.5,415C842,420 843,424 843,428C843,434 842,437 840,439Z" fill="#FFF8E6" />
          </g>
        </g>

        {/* small potion beside the candle */}
        <g>
          <path d="M890,532C878,532 872,524 874,516C876,508 882,504 886,502V490H896V502C900,504 906,508 907,516C908,524 902,532 890,532Z" fill="#A5C6AD" opacity={0.55} stroke="#C9DCCD" strokeOpacity={0.6} />
          <path d="M876,518C882,515 898,515 906,518C906,526 900,531 890,531C880,531 875,526 876,518Z" fill="#5E8670" opacity={0.8} />
          <rect x="884" y="484" width="14" height="7" rx="1.5" fill="#9B7656" />
        </g>

        {/* floating magic circle above the desk (restrained glow) */}
        <g>
          <ellipse cx="660" cy="420" rx="104" ry="104" fill={url('circleGlow')} />
          <g fill="none" stroke="#C9B5E8" strokeLinecap="round">
            <path d={wobblyLoop(660, 420, 74, 74, 0.008, 51, 16)} strokeWidth={1.8} strokeOpacity={0.8} />
            <path d={wobblyLoop(660, 420, 66, 66, 0.008, 52, 16)} strokeWidth={0.9} strokeOpacity={0.55} />
            <path d={wobblyLoop(660, 420, 34, 34, 0.012, 53, 12)} strokeWidth={0.9} strokeOpacity={0.45} />
            <path d="M660,366L705,446L615,446Z" strokeWidth={1} strokeOpacity={0.4} />
            <path d="M620,384C632,380 640,382 646,388M694,452C702,444 710,442 716,444M612,440C606,430 606,420 610,412" strokeWidth={1.2} strokeOpacity={0.6} />
          </g>
          <path d={sparkle(712, 372, 4, 1.45)} fill="#F1E6CC" />
          <path d={sparkle(608, 470, 2.6, 1.3)} fill="#F1E6CC" opacity={0.8} />
          <circle cx="660" cy="420" r="2" fill="#E8DDF5" opacity={0.7} />
        </g>
      </g>

      {/* ================= light passes ================= */}
      {/* moon beam from the window falling down-left */}
      {/* stacked low-opacity layers give the beam soft edges without a blur filter */}
      <g fill={url('beam')}>
        <path d="M470,500L810,500L740,800L250,800Z" opacity={0.45} />
        <path d="M500,502L784,502L712,800L300,800Z" opacity={0.55} />
        <path d="M536,504L760,504L680,800L350,800Z" opacity={0.6} />
      </g>
      {/* candle warmth */}
      <circle cx="840" cy="430" r="280" fill={url('candle')} />
      {/* vignette */}
      <rect width="1280" height="800" fill={url('vignette')} />
    </svg>
  );
}
