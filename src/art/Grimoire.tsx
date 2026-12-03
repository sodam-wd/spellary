/**
 * A04 Grimoire: leather book covers (5 colours x 6 emblems x gold/silver),
 * shelf spines, and an open-book frame that hosts real HTML on its pages.
 * Light: upper right. Emblems are embossed metal (shadow, body, highlight).
 */
import type { ReactNode } from 'react';
import type { BookCover as BookCoverData, CoverColor, CoverEmblem, CoverMetal } from '../domain/types';
import { a11yProps, sparkle, useArtIds, type ArtBaseProps } from './_util';
import s from './art.module.css';

export const LEATHER: Record<CoverColor, { base: string; light: string; dark: string; label: string }> = {
  violet: { base: '#4B3766', light: '#6E5490', dark: '#2A1E3D', label: '보라' },
  blue: { base: '#2D3F6A', light: '#4A5E90', dark: '#18223F', label: '파랑' },
  green: { base: '#2E5345', light: '#4A7464', dark: '#183027', label: '초록' },
  pink: { base: '#8A5470', light: '#B07896', dark: '#573047', label: '분홍' },
  brown: { base: '#5F3F33', light: '#82604E', dark: '#38241C', label: '갈색' },
};

export const METAL: Record<CoverMetal, { hi: string; mid: string; lo: string; label: string }> = {
  gold: { hi: '#F4E5BC', mid: '#D9BC83', lo: '#8C6D3E', label: '금' },
  silver: { hi: '#F4F5F8', mid: '#BFC3CF', lo: '#6F7485', label: '은' },
};

/** Area (percent of the cover) left free for an HTML book name. */
export const BOOK_NAMEPLATE = { x: 29, y: 69.5, w: 53, h: 12 } as const;

/* ---------- emblems: centred on (133,140), each with its own frame ---------- */

function starPoints(cx: number, cy: number, rays: number[], inner: number, rot = -90): string {
  const n = rays.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = ((rot + (360 / n) * i) * Math.PI) / 180;
    const b = ((rot + (360 / n) * (i + 0.5)) * Math.PI) / 180;
    d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * rays[i]).toFixed(2)},${(cy + Math.sin(a) * rays[i]).toFixed(2)}`;
    d += `L${(cx + Math.cos(b) * inner).toFixed(2)},${(cy + Math.sin(b) * inner).toFixed(2)}`;
  }
  return d + 'Z';
}

interface EmblemDraw {
  /** Solid embossed shapes. */
  body: string;
  /** Fine tooled lines (stroke only). */
  lines?: string;
  /** Beads / dots. */
  dots?: [number, number, number][];
}

const EMBLEMS: Record<CoverEmblem, EmblemDraw> = {
  moon: {
    body:
      'M152,90C121,88 95,111 95,140C95,169 120,192 152,189C133,181 120,162 120,140C120,118 133,99 152,90Z' +
      sparkle(161, 116, 8, 1.5) +
      sparkle(170, 150, 5, 1.35, 0.2) +
      sparkle(152, 168, 3.2, 1.3),
    lines: 'M84,176C76,160 74,140 80,122M186,104C192,116 194,128 192,140',
    dots: [[80, 186, 2.2], [78, 112, 1.8], [190, 96, 1.6], [196, 150, 1.4]],
  },
  star: {
    body: starPoints(133, 140, [46, 20, 38, 20, 44, 20, 36, 20], 9, -90),
    lines:
      'M133,108C151,108 165,122 165,140C165,158 151,172 133,172C115,172 101,158 101,140C101,122 115,108 133,108Z' +
      'M182,104C186,112 186,118 182,124',
    dots: [[186, 96, 3], [86, 186, 1.8], [96, 98, 1.4]],
  },
  flower: {
    body:
      'M133,136C124,122 124,104 133,96C142,104 142,122 133,136Z' +
      'M133,136C141,121 157,113 168,116C166,128 150,138 133,136Z' +
      'M133,136C150,135 165,145 167,156C155,161 140,152 133,136Z' +
      'M133,136C138,152 133,168 124,174C116,166 120,150 133,136Z' +
      'M133,136C123,150 106,156 98,150C101,138 117,132 133,136Z' +
      'M133,136C117,130 105,117 106,106C118,104 130,118 133,136Z' +
      'M122,190C108,192 96,186 92,176C104,172 116,178 122,190Z' +
      'M146,184C156,176 170,176 176,184C168,192 154,192 146,184Z',
    lines: 'M131,160C129,172 128,184 130,200M130,190C127,193 124,192 122,190M131,182C136,184 141,185 146,184',
    dots: [[133, 136, 5.5]],
  },
  gem: {
    body: 'M113,118L153,118L170,134L133,182L96,134Z',
    lines:
      'M96,134H170M113,118L121,134L133,118.5L145,134L153,118M121,134L133,182L145,134' +
      'M90,96C106,108 160,108 176,96M100,103C100,108 100,112 101,116M166,103C166,110 165,114 164,118',
    dots: [[101, 120, 3.4], [164, 122, 3.4], [133, 104, 2.4], [86, 92, 1.6], [180, 92, 1.6]],
  },
  heart: {
    body:
      'M133,184C110,166 92,152 93,129C94,114 105,104 118,104.5C126,105 131,110 133,117C135,110 141,104.5 149,104C162,104 173,114 172,130C171,152 155,166 133,184Z' +
      'M133,128C128.5,128 125.5,131.5 125.5,135.5C125.5,138.5 127,140.8 129.5,142L127.5,154H138.5L136.5,142C139,140.8 140.5,138.5 140.5,135.5C140.5,131.5 137.5,128 133,128Z',
    lines:
      'M92,176C82,168 80,154 86,146C90,141 96,142 96,148M174,108C184,112 188,124 184,132C181,137 175,136 175,131' +
      'M110,118C112,113 116,110 121,110',
    dots: [[86, 182, 2], [190, 102, 1.8]],
  },
  sun: {
    body:
      'M133,120C144,120 153,129 153,140C153,151 144,160 133,160C122,160 113,151 113,140C113,129 122,120 133,120Z' +
      starPoints(133, 140, [52, 40, 50, 40, 52, 40, 50, 40, 52, 40, 50, 40], 25, -90),
    lines:
      'M133,126C141,126 147,132 147,140C147,148 141,154 133,154C125,154 119,148 119,140C119,132 125,126 133,126Z',
    dots: [[188, 94, 1.8], [80, 190, 1.6]],
  },
};

function EmblemArt({ emblem, metalUrl, metal }: { emblem: CoverEmblem; metalUrl: string; metal: CoverMetal }) {
  const e = EMBLEMS[emblem];
  const m = METAL[metal];
  const isEvenOdd = emblem === 'heart' || emblem === 'sun';
  return (
    <g>
      {/* debossed shadow (light from upper right) */}
      <path d={e.body} fill="#000" opacity={0.35} transform="translate(-1.6 2)" fillRule={isEvenOdd ? 'evenodd' : 'nonzero'} />
      {e.lines && <path d={e.lines} fill="none" stroke="#000" strokeOpacity={0.3} strokeWidth={2} transform="translate(-1 1.4)" strokeLinecap="round" />}
      <path d={e.body} fill={metalUrl} fillRule={isEvenOdd ? 'evenodd' : 'nonzero'} stroke={m.lo} strokeWidth={0.8} strokeLinejoin="round" />
      {e.lines && <path d={e.lines} fill="none" stroke={m.mid} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />}
      {/* highlight edge */}
      <path d={e.body} fill="none" stroke={m.hi} strokeOpacity={0.55} strokeWidth={0.7} transform="translate(0.6 -0.6)" fillRule="evenodd" />
      {e.dots?.map(([x, y, r], i) => (
        <g key={i}>
          <circle cx={x - 0.8} cy={y + 1} r={r} fill="#000" opacity={0.3} />
          <circle cx={x} cy={y} r={r} fill={metalUrl} />
        </g>
      ))}
    </g>
  );
}

/* ---------- cover ---------- */

const COVER_BOARD =
  'M30,6C92,4 176,4 227,7.5C233,8 236.5,12 236.5,19L235.5,300C235.5,307.5 231,312 223,312.5C168,315.5 92,315.5 30,314Z';
const TOOLING =
  'M44,20C98,18.5 170,18.5 218,21C221,21.2 222.5,23 222.5,26L221.6,294C221.6,297 220,298.6 217,298.8C168,301.2 98,301.2 44,300Z';

export interface BookCoverProps extends ArtBaseProps {
  cover: BookCoverData;
}

export function BookCover({ cover, title, className }: BookCoverProps) {
  const { id, url } = useArtIds();
  const l = LEATHER[cover.color];
  const m = METAL[cover.metal];
  return (
    <svg viewBox="0 0 240 320" className={className} data-cover={`${cover.color}-${cover.emblem}-${cover.metal}`} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={id('lea')} x1="0.95" y1="0" x2="0.1" y2="1">
          <stop offset="0" stopColor={l.light} />
          <stop offset="0.45" stopColor={l.base} />
          <stop offset="1" stopColor={l.dark} />
        </linearGradient>
        <linearGradient id={id('spine')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={l.dark} />
          <stop offset="0.55" stopColor={l.base} />
          <stop offset="1" stopColor={l.dark} />
        </linearGradient>
        <linearGradient id={id('met')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={m.hi} />
          <stop offset="0.45" stopColor={m.mid} />
          <stop offset="1" stopColor={m.lo} />
        </linearGradient>
        <pattern id={id('grain')} width="97" height="83" patternUnits="userSpaceOnUse" patternTransform="rotate(-11)">
          {/* irregular pebbling: uneven sizes and spacing so the tile never reads as dots */}
          <path d="M6,9C9,7 13,8 12.5,11.5C12,14 8,14.5 6.5,12.5C5.5,11.5 5,10 6,9ZM31,23C33,22.2 35,23.4 34.4,25.4C33.8,27 31.4,27 30.6,25.6C30.1,24.6 30.2,23.5 31,23ZM58,6C62,5 65,7.5 63.6,10.4C62.4,12.6 58.6,12.4 57.4,10.2C56.6,8.6 56.8,6.6 58,6ZM80,30C82.4,29.4 84,31.2 83,33C82.2,34.4 80,34.2 79.4,32.8C79,31.8 79.2,30.4 80,30ZM17,47C21,45.4 25.4,47.6 24.6,51.4C24,54.4 19.6,55.6 17.4,53.4C15.8,51.8 15.4,48.4 17,47ZM47,58C48.6,57.4 50,58.6 49.6,60C49.2,61.2 47.4,61.4 46.8,60.4C46.4,59.6 46.4,58.4 47,58ZM69,63C73,61.4 77.6,63.4 77,67C76.4,70 72,71 69.8,69C68.2,67.6 67.6,64.4 69,63ZM88,75C89.4,74.6 90.8,75.6 90.4,77C90,78 88.4,78.2 87.8,77.4C87.4,76.6 87.6,75.4 88,75ZM38,76C40,75.2 42,76.4 41.4,78.4C40.8,79.8 38.6,79.8 38,78.6C37.6,77.6 37.4,76.6 38,76Z" fill="#000" opacity="0.075" />
          <path d="M22,4C25,3 28,4.5 27,6.5M52,36C55,35 57,37 56,38.5M8,30C10,29 11.5,30.5 10.5,31.6M74,46C77,45 79,46.6 78,48M60,78C62,77 63.5,78.4 62.6,79.4" fill="none" stroke="#fff" strokeOpacity="0.06" strokeWidth="1" />
        </pattern>
        <radialGradient id={id('sheen')} cx="0.78" cy="0.12" r="0.7">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('clip')}>
          <path d={COVER_BOARD} />
        </clipPath>
      </defs>

      {/* page block peeking at the bottom/right edge */}
      <path d="M232,14L239,18L238,306C238,310 235,314 230,314.5L224,316Z" fill="#E9DCC4" />
      <path d="M234.5,24V300M236.6,30V296" stroke="#C9B48F" strokeWidth={0.6} />

      <path d={COVER_BOARD} fill={url('lea')} />
      <g clipPath={url('clip')}>
        <rect width="240" height="320" fill={url('grain')} />
        <rect width="240" height="320" fill={url('sheen')} />
        {/* spine wrap and hinge groove */}
        <rect x="0" y="0" width="30" height="320" fill={url('spine')} />
        <path d="M30,4V316" stroke="#000" strokeOpacity={0.35} strokeWidth={2.4} />
        <path d="M33,4V316" stroke="#fff" strokeOpacity={0.08} strokeWidth={1.2} />
        <path d="M2,52C10,50 20,50 28,52M2,58C10,56 20,56 28,58M2,262C10,260 20,260 28,262M2,268C10,266 20,266 28,268" fill="none" stroke={m.mid} strokeOpacity={0.7} strokeWidth={1.1} />
        {/* worn edges */}
        <path d="M226,8C232,9 235,13 235.6,20M224,312C230,311 234,307 234.8,300" fill="none" stroke="#fff" strokeOpacity={0.14} strokeWidth={2} />
        <path d="M36,312C90,314 160,314 222,311" fill="none" stroke="#000" strokeOpacity={0.3} strokeWidth={2} />
      </g>

      {/* blind tooling frame + metal fillet */}
      <path d={TOOLING} fill="none" stroke="#000" strokeOpacity={0.28} strokeWidth={2} transform="translate(-0.8 1)" />
      <path d={TOOLING} fill="none" stroke={m.mid} strokeOpacity={0.55} strokeWidth={0.9} />
      <path d="M52,30C104,28.5 168,28.5 210,31" fill="none" stroke={m.mid} strokeOpacity={0.35} strokeWidth={0.7} />

      {/* metal corners on the fore-edge side; spine side stays soft */}
      {[false, true].map((bottom) => (
        <g key={String(bottom)} transform={bottom ? 'translate(0 320) scale(1 -1)' : undefined}>
          <path d="M237,7L192,7C197,12 204,13 209,18C214,23 214,30 220,35C226,40 232,42 237,50Z" fill="#000" opacity={0.3} transform="translate(-1.4 1.6)" />
          <path d="M237,7L192,7C197,12 204,13 209,18C214,23 214,30 220,35C226,40 232,42 237,50Z" fill={url('met')} stroke={m.lo} strokeWidth={0.8} />
          <path d="M205,11C210,14 213,18 215,24C217,28 221,31 226,32" fill="none" stroke={m.lo} strokeWidth={1} strokeLinecap="round" />
          <circle cx="224" cy="18" r="2.2" fill={m.lo} />
          <circle cx="224.5" cy="17.5" r="1.2" fill={m.hi} />
        </g>
      ))}

      {/* clasp strap on the fore edge */}
      <path d="M240,146C228,146 214,147 206,150C204,156 204,164 206,170C214,173 228,174 240,174Z" fill={l.dark} />
      <path d="M206,150C204,156 204,164 206,170" fill="none" stroke="#000" strokeOpacity={0.3} strokeWidth={1.5} />
      <path d="M214,148C210,154 210,166 214,172L226,173C222,166 222,154 226,147Z" fill={url('met')} stroke={m.lo} strokeWidth={0.8} />
      <circle cx="218.5" cy="160" r="2.4" fill={m.lo} />

      <EmblemArt emblem={cover.emblem} metalUrl={url('met')} metal={cover.metal} />

      {/* nameplate (left blank for HTML title) */}
      <path d="M72,224C110,221.5 156,221.5 194,224L193,260C156,262.5 110,262.5 73,260Z" fill="#000" opacity={0.28} transform="translate(-1 1.4)" />
      <path d="M72,224C110,221.5 156,221.5 194,224L193,260C156,262.5 110,262.5 73,260Z" fill={l.dark} stroke={url('met')} strokeWidth={2} />
      <path d="M78,229C112,227 154,227 188,229" fill="none" stroke={m.hi} strokeOpacity={0.25} strokeWidth={0.8} />
      <circle cx="68" cy="242" r="2" fill={url('met')} />
      <circle cx="198" cy="242" r="2" fill={url('met')} />
    </svg>
  );
}

/* ---------- spine ---------- */

export interface BookSpineProps extends ArtBaseProps {
  cover: BookCoverData;
  /** Rendered height in px. Width = height * 0.22. */
  height?: number;
}

const EMBLEM_MINI: Record<CoverEmblem, string> = {
  moon: 'M27,100C19,99.5 13,105 13,112C13,119 19,124.5 27,124C22,121.5 19.5,117 19.5,112C19.5,107 22,102.5 27,100Z' + sparkle(31, 106, 3, 1.4),
  star: starPoints(24, 112, [12, 6, 10, 6, 12, 6, 10, 6], 3),
  flower:
    'M24,111C21,106 21,101 24,98C27,101 27,106 24,111ZM24,111C27,107 31,106 34,108C32,112 28,113 24,111ZM24,111C28,112 30,116 29,120C25,120 23,116 24,111ZM24,111C23,116 20,119 16,119C16,115 19,112 24,111ZM24,111C19,111 15,108 14,105C18,103 22,106 24,111Z',
  gem: 'M18,104L30,104L35,109L24,123L13,109Z',
  heart: 'M24,123C17,118 13,114 13,108.5C13,104.5 16,102 19.5,102C21.8,102 23.2,103.4 24,105C24.8,103.4 26.2,102 28.5,102C32,102 35,104.5 35,108.5C35,114 31,118 24,123Z',
  sun: starPoints(24, 112, [12, 9, 12, 9, 12, 9, 12, 9, 12, 9, 12, 9], 6),
};

export function BookSpine({ cover, title, height = 220, className }: BookSpineProps) {
  const { id, url } = useArtIds();
  const l = LEATHER[cover.color];
  const m = METAL[cover.metal];
  const width = Math.round(height * 0.22 * 100) / 100;
  return (
    <svg viewBox="0 0 48 220" width={width} height={height} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={id('cyl')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={l.dark} />
          <stop offset="0.35" stopColor={l.base} />
          <stop offset="0.68" stopColor={l.light} />
          <stop offset="1" stopColor={l.dark} />
        </linearGradient>
        <linearGradient id={id('met')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={m.hi} />
          <stop offset="0.5" stopColor={m.mid} />
          <stop offset="1" stopColor={m.lo} />
        </linearGradient>
      </defs>
      <path d="M3,4C16,2 32,2 45,4C46.5,4.5 47,6 47,8V212C47,214 46,215.5 44,216C32,218 16,218 4,216C2,215.5 1,214 1,212V8C1,6 1.5,4.5 3,4Z" fill={url('cyl')} />
      {/* raised bands */}
      {[22, 34, 186, 198].map((y) => (
        <g key={y}>
          <path d={`M1,${y}C16,${y - 2} 32,${y - 2} 47,${y}`} fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={3} />
          <path d={`M1,${y - 1}C16,${y - 3} 32,${y - 3} 47,${y - 1}`} fill="none" stroke={url('met')} strokeWidth={1.3} />
        </g>
      ))}
      {/* blank label for an HTML name if wanted */}
      <path d="M8,50C18,48.5 30,48.5 40,50V84C30,85.5 18,85.5 8,84Z" fill={l.dark} stroke={url('met')} strokeWidth={1} />
      <path d={EMBLEM_MINI[cover.emblem]} fill={url('met')} stroke={m.lo} strokeWidth={0.5} fillRule="evenodd" />
      <path d="M36,8V212" stroke="#fff" strokeOpacity={0.1} strokeWidth={2} />
    </svg>
  );
}

/* ---------- open book frame ---------- */

export interface OpenBookProps {
  children?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  className?: string;
  cover?: BookCoverData;
}

export function OpenBook({ children, left, right, className, cover }: OpenBookProps) {
  const { id, url } = useArtIds();
  const l = LEATHER[cover?.color ?? 'violet'];
  const m = METAL[cover?.metal ?? 'gold'];
  return (
    <div className={[s.openBook, className].filter(Boolean).join(' ')}>
      <svg viewBox="0 0 480 320" className={s.fill} aria-hidden="true" focusable="false" preserveAspectRatio="none" overflow="hidden" style={{ overflow: 'hidden' }}>
        <defs>
          <linearGradient id={id('pl')} x1="240" y1="0" x2="26" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#D9C29C" />
            <stop offset="0.07" stopColor="#EBDCC0" />
            <stop offset="0.25" stopColor="#F8EEDB" />
            <stop offset="1" stopColor="#F3E6CC" />
          </linearGradient>
          <linearGradient id={id('pr')} x1="240" y1="0" x2="454" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#D9C29C" />
            <stop offset="0.06" stopColor="#EEE0C6" />
            <stop offset="0.3" stopColor="#FBF3E4" />
            <stop offset="1" stopColor="#F1E2C6" />
          </linearGradient>
          <linearGradient id={id('lea')} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={l.light} />
            <stop offset="0.5" stopColor={l.base} />
            <stop offset="1" stopColor={l.dark} />
          </linearGradient>
          <linearGradient id={id('met')} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={m.hi} />
            <stop offset="0.5" stopColor={m.mid} />
            <stop offset="1" stopColor={m.lo} />
          </linearGradient>
        </defs>
        {/* boards */}
        <path d="M240,18C170,8 80,6 10,12C6,12.5 4,15 4,19L6,300C6,305 9,308 14,308C86,304 170,306 240,316C310,306 394,304 466,308C471,308 474,305 474,300L476,19C476,15 474,12.5 470,12C400,6 310,8 240,18Z" fill={url('lea')} />
        <path d="M240,18C170,8 80,6 10,12C6,12.5 4,15 4,19L6,300C6,305 9,308 14,308C86,304 170,306 240,316C310,306 394,304 466,308C471,308 474,305 474,300L476,19C476,15 474,12.5 470,12C400,6 310,8 240,18Z" fill="none" stroke={url('met')} strokeWidth={1.2} opacity={0.6} />
        {/* page stacks */}
        <path d="M240,24C176,13 92,12 22,18L22,298C92,294 176,296 240,308Z" fill="#DCC7A2" />
        <path d="M240,24C304,13 388,12 458,18L458,298C388,294 304,296 240,308Z" fill="#DCC7A2" />
        <path d="M22,292C92,288 176,290 240,302M22,295C92,291 176,293 240,305M458,292C388,288 304,290 240,302M458,295C388,291 304,293 240,305" fill="none" stroke="#B39C76" strokeWidth={0.7} />
        {/* top pages: the curve sinks into the gutter */}
        <path d="M240,30C200,16 110,12 28,18C26,18 25,19.5 25,21.5L26,286C104,282 186,284 240,298Z" fill={url('pl')} />
        <path d="M240,30C280,16 370,12 452,18C454,18 455,19.5 455,21.5L454,286C376,282 294,284 240,298Z" fill={url('pr')} />
        <path d="M240,30V298" stroke="#9E8460" strokeOpacity={0.55} strokeWidth={1} />
        {/* gold foil corner flourishes, different on each page */}
        <g fill="none" stroke={url('met')} strokeWidth={1.1} strokeLinecap="round" opacity={0.85}>
          <path d="M30,32C34,27 41,25 47,26M30,32C29,37 30,42 33,45" />
          <path d="M448,286C444,291 437,293 430,292M448,286C449,280 448,275 445,271" />
          <path d="M432,26C440,25 445,28 447,33" />
        </g>
        <path d={sparkle(38, 36, 2.2, 1.4)} fill={url('met')} />
        <path d={sparkle(441, 282, 2, 1.4)} fill={url('met')} />
        {/* ribbon bookmark lying across the right page and over the edge */}
        <path d="M246,24C252,90 261,184 266,282L271,317L265.5,310L260,317L257,282C251,184 244,90 238,24Z" fill="#D9A9C4" />
        <path d="M242,26C248,92 256,186 261.5,290" fill="none" stroke="#B5809D" strokeWidth={1.2} />
      </svg>
      {children !== undefined && <div className={`${s.page} ${s.spread}`}>{children}</div>}
      {left !== undefined && <div className={`${s.page} ${s.left}`}>{left}</div>}
      {right !== undefined && <div className={`${s.page} ${s.right}`}>{right}</div>}
    </div>
  );
}
