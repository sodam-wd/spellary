/**
 * A01 Brand: open grimoire + rising starlight (D66, D67).
 * Variants: dark (default, for midnight backgrounds), light (for parchment /
 * white backgrounds), mono (currentColor only). AppIcon is the 64x64 mark.
 */
import { a11yProps, sparkle, useArtIds, type ArtBaseProps } from './_util';

export type BrandVariant = 'dark' | 'light' | 'mono';

interface Palette {
  pageLight: string;
  pageShade: string;
  pageBlock: string;
  pageLine: string;
  cover: string;
  coverEdge: string;
  gold: string;
  starA: string;
  starB: string;
  spark: string;
  ribbon: string;
  ribbonShade: string;
  ink: string;
  word: string;
  wordAccent: string;
}

const PALETTES: Record<Exclude<BrandVariant, 'mono'>, Palette> = {
  dark: {
    pageLight: '#F8EEDB',
    pageShade: '#E3CFAB',
    pageBlock: '#CDB48C',
    pageLine: 'none',
    cover: '#59404B',
    coverEdge: '#3B2A34',
    gold: '#D9BC83',
    starA: '#F4EEFB',
    starB: '#B49AD8',
    spark: '#F1E2BC',
    ribbon: '#D9A9C4',
    ribbonShade: '#B5809D',
    ink: '#8C7A92',
    word: '#F8EEDB',
    wordAccent: '#D9BC83',
  },
  light: {
    pageLight: '#FFF9EE',
    pageShade: '#EAD8B6',
    pageBlock: '#D4BC94',
    pageLine: '#302640',
    cover: '#302640',
    coverEdge: '#1F1A2E',
    gold: '#B08A4E',
    starA: '#9A7FC4',
    starB: '#6E5496',
    spark: '#A27D43',
    ribbon: '#C98DAE',
    ribbonShade: '#A56C8B',
    ink: '#8A7890',
    word: '#302640',
    wordAccent: '#8E6C38',
  },
};

/* Shared geometry (340 x 210). The spine sits a little right of centre's
   visual weight so the right page reads wider, like a book lying open. */
const LEFT_PAGE =
  'M170,76C152,64 121,58 89,65C85,66 81,68 78,71L80,120C112,112 146,116 170,130Z';
const RIGHT_PAGE =
  'M170,76C190,62 224,56 255,62C259,63 262,65 264,67L259,118C228,110 194,114 170,130Z';
const LEFT_BLOCK = 'M170,80L77,74L78,126C112,118 146,122 170,136Z';
const RIGHT_BLOCK = 'M170,80L265,70L261,124C228,116 194,120 170,136Z';
const COVER =
  'M170,84L73,78L74,132C110,124 146,128 170,142C194,128 230,124 266,128L268,74Z';
const RIBBON = 'M167,128C170,140 163,149 167,163L171.5,157L176.5,164C174,149 179,139 175,128Z';
const STAR_MAIN = 'M170,76C163,60 178,50 176,37C174,27 184,21 190,15';
const STAR_SIDE = 'M171,78C181,68 195,67 199,54';

export interface BrandLogoProps extends ArtBaseProps {
  variant?: BrandVariant;
}

export function BrandLogo({ variant = 'dark', className, title }: BrandLogoProps) {
  const { id, url } = useArtIds();
  const mono = variant === 'mono';
  const p = mono ? null : PALETTES[variant];
  const c = (k: keyof Palette) => (p ? p[k] : 'currentColor');

  return (
    <svg viewBox="0 0 340 210" className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      {!mono && (
        <defs>
          <linearGradient id={id('pl')} x1="170" y1="0" x2="78" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={c('pageShade')} />
            <stop offset="0.22" stopColor={c('pageLight')} />
            <stop offset="1" stopColor={c('pageLight')} />
          </linearGradient>
          <linearGradient id={id('pr')} x1="170" y1="0" x2="264" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={c('pageShade')} />
            <stop offset="0.3" stopColor={c('pageLight')} />
            <stop offset="1" stopColor={c('pageShade')} stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id={id('st')} x1="170" y1="78" x2="190" y2="14" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={c('starB')} stopOpacity="0" />
            <stop offset="0.35" stopColor={c('starB')} stopOpacity="0.85" />
            <stop offset="1" stopColor={c('starA')} />
          </linearGradient>
          <radialGradient id={id('halo')}>
            <stop offset="0" stopColor={c('spark')} stopOpacity="0.38" />
            <stop offset="1" stopColor={c('spark')} stopOpacity="0" />
          </radialGradient>
        </defs>
      )}

      {/* cover board and page block */}
      {mono ? (
        <path d={COVER} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
      ) : (
        <>
          <path d={COVER} fill={c('cover')} stroke={c('coverEdge')} strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M74,129C110,121 146,125 170,139C194,125 230,121 266,125" fill="none" stroke={c('gold')} strokeWidth="1.1" opacity="0.9" />
          <path d={LEFT_BLOCK} fill={c('pageBlock')} />
          <path d={RIGHT_BLOCK} fill={c('pageBlock')} />
          <path d="M79,123C112,115 146,119 170,133M80,120.5C112,113 146,117 170,131" fill="none" stroke={c('coverEdge')} strokeOpacity="0.25" strokeWidth="0.6" />
          <path d="M260,121C228,113 194,117 170,133" fill="none" stroke={c('coverEdge')} strokeOpacity="0.25" strokeWidth="0.6" />
        </>
      )}

      {/* ribbon bookmark */}
      <path d={RIBBON} fill={c('ribbon')} />
      {!mono && <path d="M171,129C173,140 169,150 171.5,157" fill="none" stroke={c('ribbonShade')} strokeWidth="1.1" />}

      {/* pages */}
      <path
        d={LEFT_PAGE}
        fill={mono ? 'none' : url('pl')}
        stroke={mono ? 'currentColor' : c('pageLine')}
        strokeWidth={mono ? 2.4 : 1}
        strokeLinejoin="round"
      />
      <path
        d={RIGHT_PAGE}
        fill={mono ? 'none' : url('pr')}
        stroke={mono ? 'currentColor' : c('pageLine')}
        strokeWidth={mono ? 2.4 : 1}
        strokeLinejoin="round"
      />
      {/* a page lifting from the right stack: the "turning" curl */}
      <path
        d="M170,77C186,68 204,63 222,64C214,72 208,86 206,106C194,108 180,118 170,128"
        fill={mono ? 'none' : c('pageLight')}
        stroke={mono ? 'currentColor' : c('pageShade')}
        strokeWidth={mono ? 1.6 : 0.9}
        strokeLinejoin="round"
        opacity={mono ? 0.7 : 1}
      />
      {/* faint handwritten lines */}
      <g fill="none" stroke={c('ink')} strokeWidth="1.2" strokeLinecap="round" opacity={mono ? 0.55 : 0.6}>
        <path d="M100,80C116,75 136,76 154,83" />
        <path d="M98,90C112,86 128,86 141,90M146,91.5C150,92.5 153,94 156,95.5" />
        <path d="M99,100C116,96 136,97 152,104" />
        <path d="M226,76C234,74 242,73 248,74M224,86C232,84 241,83 247,84" />
      </g>

      {/* rising starlight */}
      {!mono && <circle cx="190" cy="15" r="20" fill={url('halo')} />}
      <path d={STAR_MAIN} fill="none" stroke={mono ? 'currentColor' : url('st')} strokeWidth="2.2" strokeLinecap="round" />
      <path d={STAR_SIDE} fill="none" stroke={mono ? 'currentColor' : url('st')} strokeWidth="1.1" strokeLinecap="round" opacity="0.8" />
      <g fill={c('spark')}>
        <path d={sparkle(190, 15, 6.5, 1.5)} />
        <path d={sparkle(151, 42, 4.2, 1.3, 0.2)} />
        <path d={sparkle(208, 50, 2.8, 1.25)} />
        <circle cx="181" cy="33" r="1.3" />
        <circle cx="161" cy="59" r="1" />
        <circle cx="203" cy="31" r="1.1" />
        <circle cx="196" cy="64" r="0.9" />
      </g>

      {/* wordmark: Cinzel Decorative, textLength keeps the width stable even
          while the webfont is still loading (fallback serif). */}
      <text
        x="170"
        y="194"
        textAnchor="middle"
        textLength="236"
        lengthAdjust="spacingAndGlyphs"
        fill={c('word')}
        style={{ fontFamily: "'Cinzel Decorative', 'Cormorant Garamond', Georgia, serif", fontWeight: 700, fontSize: 38, letterSpacing: '0.04em' }}
      >
        Spellary
      </text>
      <path d="M124,203C150,199 190,199 216,203" fill="none" stroke={c('wordAccent')} strokeWidth="1" strokeLinecap="round" opacity="0.75" />
      <path d={sparkle(170, 202.5, 2.2, 1.2)} fill={c('wordAccent')} />
    </svg>
  );
}

export interface AppIconProps {
  size?: number;
  title?: string;
  className?: string;
}

/** 64x64 app mark (same drawing as public/favicon.svg). */
export function AppIcon({ size = 64, title, className }: AppIconProps) {
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <radialGradient id={id('bg')} cx="0.72" cy="0.18" r="0.95">
          <stop offset="0" stopColor="#3A2E52" />
          <stop offset="0.55" stopColor="#221F3A" />
          <stop offset="1" stopColor="#17182E" />
        </radialGradient>
        <linearGradient id={id('pg')} x1="32" y1="0" x2="10" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E3CFAB" />
          <stop offset="0.3" stopColor="#F8EEDB" />
        </linearGradient>
        <linearGradient id={id('pg2')} x1="32" y1="0" x2="54" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E3CFAB" />
          <stop offset="0.35" stopColor="#F8EEDB" />
        </linearGradient>
      </defs>
      <path d="M14,2H50C57,2 62,7 62,14V50C62,57 57,62 50,62H14C7,62 2,57 2,50V14C2,7 7,2 14,2Z" fill={url('bg')} />
      <path d="M32,34L9,30L10,49C18,47 26,48 32,52C38,48 46,47 54,49L55,30Z" fill="#59404B" />
      <path d="M10,48C18,46 26,47 32,51C38,47 46,46 54,48" fill="none" stroke="#D9BC83" strokeWidth="0.9" />
      <path d="M32.4,49.5C33.2,53 31.6,55.5 32.6,59L34,57.2L35.6,59.4C35,55.5 36.2,52.6 35.2,49.5Z" fill="#D9A9C4" />
      <path d="M32,31C27,27 19,25 11,27.5L12,46C19,44 26,45 32,49.5Z" fill={url('pg')} />
      <path d="M32,31C37,27 45,25 53,27L52,45.5C45,44 38,45 32,49.5Z" fill={url('pg2')} />
      <path d="M32,31.5C30,24 36,21 35,15.5" fill="none" stroke="#B49AD8" strokeWidth="1.6" strokeLinecap="round" />
      <path d={sparkle(36.5, 11.5, 4.4, 1.5)} fill="#F1E2BC" />
      <path d={sparkle(26, 18, 2, 1.3)} fill="#F1E2BC" opacity="0.85" />
      <circle cx="42" cy="20" r="0.9" fill="#F1E2BC" />
    </svg>
  );
}
