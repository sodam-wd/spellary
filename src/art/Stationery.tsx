/**
 * A05 Stationery: cream letter paper frame (hosts a real <textarea>),
 * lavender envelope with an organic pink ribbon + wax seal, and wax seals
 * for the three seal modes. Light from the upper right.
 *
 * Envelope states: 'sealed' (flap closed, ribbon + seal), 'opening'
 * (CSS transition plays: seal fades, flap folds back, letter rises), 'open'
 * (same end pose). prefers-reduced-motion switches instantly.
 */
import type { ReactNode } from 'react';
import type { SealMode } from '../domain/types';
import { a11yProps, smoothLoop, rand, sparkle, useArtIds, type ArtBaseProps } from './_util';
import s from './art.module.css';

/* ---------- letter paper ---------- */

export interface LetterPaperProps {
  children?: ReactNode;
  className?: string;
}

export function LetterPaper({ children, className }: LetterPaperProps) {
  const { id, url } = useArtIds();
  return (
    <div className={[s.letterPaper, className].filter(Boolean).join(' ')}>
      <svg className={s.fill} viewBox="0 0 400 280" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={id('p')} x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFF9EE" />
            <stop offset="0.5" stopColor="#F8EEDB" />
            <stop offset="1" stopColor="#EEDDBE" />
          </linearGradient>
          <radialGradient id={id('age')} cx="0.1" cy="0.95" r="0.6">
            <stop offset="0" stopColor="#C9A97A" stopOpacity="0.22" />
            <stop offset="1" stopColor="#C9A97A" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* contact shadow (lower left) */}
        <path d="M6,12C110,9 290,9 394,10L392,276C290,279 110,279 4,276Z" fill="#17182E" opacity={0.22} transform="translate(-4 5)" />
        {/* deckled sheet */}
        <path
          d="M5,8C40,6.5 70,8.5 110,7C160,5.5 200,8 250,6.5C300,5 350,7.5 395,6.5C394,40 396.5,80 395,120C394,170 396,220 394.5,272C350,273.5 300,271.5 250,273C200,274.5 150,272 100,273.5C70,274.5 40,272.5 6,273.5C7.5,230 5,180 6.5,140C7.5,90 5,50 5,8Z"
          fill={url('p')}
        />
        <path d="M5,8C40,6.5 70,8.5 110,7C160,5.5 200,8 250,6.5C300,5 350,7.5 395,6.5C394,40 396.5,80 395,120C394,170 396,220 394.5,272C350,273.5 300,271.5 250,273C200,274.5 150,272 100,273.5C70,274.5 40,272.5 6,273.5C7.5,230 5,180 6.5,140C7.5,90 5,50 5,8Z" fill={url('age')} />
        {/* subtle fibres */}
        <g fill="none" stroke="#C9B08A" strokeOpacity={0.22} strokeWidth={0.5} strokeLinecap="round">
          <path d="M60,50C66,49 70,51 75,50M300,90C306,88 310,91 316,90M120,200C126,199 130,201 134,200M340,230C344,229 348,231 352,230M210,140C214,139 218,141 222,139" />
        </g>
        {/* margin rule in faded rose ink */}
        <path d="M34,10V270" stroke="#E5A5AD" strokeOpacity={0.4} strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
      </svg>
      {/* fixed-size ornaments (not stretched) */}
      <svg className={s.paperSprig} viewBox="0 0 80 64" aria-hidden="true" focusable="false">
        <g fill="none" stroke="#7E9C86" strokeWidth={1.4} strokeLinecap="round">
          <path d="M6,58C18,44 34,30 58,18" />
          <path d="M20,44C16,36 18,28 24,24C28,32 26,40 20,44Z" fill="#A5C6AD" fillOpacity={0.55} />
          <path d="M34,33C34,25 40,19 47,18C47,26 41,32 34,33Z" fill="#A5C6AD" fillOpacity={0.55} />
          <path d="M28,40C36,38 44,40 48,46C40,49 32,46 28,40Z" fill="#A5C6AD" fillOpacity={0.45} />
        </g>
        <path d="M58,18C62,12 68,12 70,16C72,20 66,24 62,22C64,26 58,28 56,24C54,21 56,19 58,18Z" fill="#D9A9C4" />
        <circle cx="62" cy="19" r="1.6" fill="#D9BC83" />
      </svg>
      <svg className={s.paperCorner} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <path d="M44,8C44,26 32,40 10,44M44,20C40,30 32,36 22,40" fill="none" stroke="#C9A867" strokeWidth={1.1} strokeLinecap="round" />
        <path d={sparkle(40, 38, 3, 1.4)} fill="#C9A867" />
      </svg>
      <div className={s.letterContent}>{children}</div>
    </div>
  );
}

/* ---------- wax seal ---------- */

const WAX: Record<SealMode, { base: string; light: string; dark: string; label: string }> = {
  plain: { base: '#C97A8C', light: '#E5A5AD', dark: '#8A4659', label: '일반 봉인' },
  spell: { base: '#6A4F92', light: '#9C82C6', dark: '#3B2A58', label: '비밀 주문 봉인' },
  riddle: { base: '#34426F', light: '#5C6CA2', dark: '#1B2343', label: '수수께끼 봉인' },
};

function waxBlob(cx: number, cy: number, r: number, seed: number): string {
  const rr = rand(seed);
  const n = 11;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (rr() - 0.35) * 0.16;
    return { x: cx + Math.cos(a) * r * k, y: cy + Math.sin(a) * r * k };
  });
  return smoothLoop(pts);
}

const SEAL_MARK: Record<SealMode, string> = {
  plain:
    'M48,62C39,55.5 33.5,50.5 34,44C34.4,39.6 37.6,36.8 41.2,37C44.2,37.2 46.6,39 48,41.8C49.4,39 51.8,37.2 54.8,37C58.4,36.8 61.6,39.6 62,44C62.4,50.5 57,55.5 48,62Z',
  spell: sparkle(48, 48, 10.5, 1.5, 0.15) + sparkle(59, 39, 3.2, 1.3) + sparkle(38.5, 58, 2.4, 1.3),
  riddle:
    'M48,34C52.6,34 56,37.6 55.8,42C55.7,44.6 54.4,46.8 52.4,48L55,61H41L43.6,48C41.6,46.8 40.2,44.6 40.2,42C40.2,37.6 43.6,34 48,34Z',
};

export interface WaxSealProps extends ArtBaseProps {
  mode: SealMode;
  size?: number;
}

export function WaxSeal({ mode, size = 96, title, className }: WaxSealProps) {
  return (
    <svg viewBox="0 0 96 96" width={size} height={size} className={className} data-seal={mode} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <WaxSealBody mode={mode} />
    </svg>
  );
}

function WaxSealBody({ mode }: { mode: SealMode }) {
  const { id, url } = useArtIds();
  const w = WAX[mode];
  const seed = mode === 'plain' ? 5 : mode === 'spell' ? 17 : 29;
  return (
    <g>
      <defs>
        <radialGradient id={id('wax')} cx="0.66" cy="0.3" r="0.8">
          <stop offset="0" stopColor={w.light} />
          <stop offset="0.5" stopColor={w.base} />
          <stop offset="1" stopColor={w.dark} />
        </radialGradient>
        <linearGradient id={id('foil')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F4E5BC" />
          <stop offset="0.5" stopColor="#D9BC83" />
          <stop offset="1" stopColor="#9A7A45" />
        </linearGradient>
      </defs>
      <path d={waxBlob(48, 50, 41, seed)} fill="#17182E" opacity={0.25} transform="translate(-2 3)" />
      <path d={waxBlob(48, 48, 41, seed)} fill={url('wax')} />
      {/* pressed ring */}
      <path d={waxBlob(48, 48, 29, seed + 1)} fill={w.dark} opacity={0.35} />
      <path d={waxBlob(48, 48, 28, seed + 1)} fill={url('wax')} />
      <path d={waxBlob(48, 48, 28, seed + 1)} fill="none" stroke={w.light} strokeOpacity={0.5} strokeWidth={1} transform="translate(0.8 -0.8)" />
      {/* foil mark */}
      <path d={SEAL_MARK[mode]} fill="#000" opacity={0.3} transform="translate(-0.8 1.2)" />
      <path d={SEAL_MARK[mode]} fill={url('foil')} />
      {/* glossy highlight on the wax, upper right */}
      <path d="M66,20C74,25 79,33 80,42" fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={3} strokeLinecap="round" />
      <circle cx="22" cy="70" r="1.6" fill="#fff" opacity={0.18} />
    </g>
  );
}

/* ---------- envelope ---------- */

export interface EnvelopeProps extends ArtBaseProps {
  state: 'open' | 'sealed' | 'opening';
  /** Seal shown on the flap (default plain). */
  mode?: SealMode;
}

const BODY = 'M38,92C130,88 270,88 362,92L363,264C270,268 130,268 37,264Z';
const POCKET = 'M37,264L38,94C92,140 148,172 200,182C252,172 308,140 362,94L363,264C270,268 130,268 37,264Z';
const FLAP_DOWN = 'M38,92C130,89 270,89 362,92C320,126 262,160 200,170C138,160 80,126 38,92Z';
const FLAP_UP = 'M38,92C130,95 270,95 362,92C320,58 262,24 200,14C138,24 80,58 38,92Z';

export function Envelope({ state, mode = 'plain', title, className }: EnvelopeProps) {
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 400 280" className={[s.envelope, className].filter(Boolean).join(' ')} data-state={state} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={id('back')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8E74B4" />
          <stop offset="1" stopColor="#A68CCB" />
        </linearGradient>
        <linearGradient id={id('front')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D2C0EA" />
          <stop offset="0.5" stopColor="#B49AD8" />
          <stop offset="1" stopColor="#9C80C4" />
        </linearGradient>
        <linearGradient id={id('flap')} x1="1" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#C8B3E4" />
          <stop offset="1" stopColor="#A287CB" />
        </linearGradient>
        <linearGradient id={id('foil')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F4E5BC" />
          <stop offset="0.5" stopColor="#D9BC83" />
          <stop offset="1" stopColor="#9A7A45" />
        </linearGradient>
      </defs>
      <ellipse cx="196" cy="270" rx="170" ry="8" fill="#17182E" opacity={0.3} />
      <path d={BODY} fill={url('back')} />
      {/* flap folded back (visible when open) */}
      <path className={s.flapBack} d={FLAP_UP} fill={url('flap')} />
      <path className={s.flapBack} d="M60,90C120,60 160,36 200,24C240,36 290,62 340,90" fill="none" stroke="#E8DDF5" strokeOpacity={0.5} strokeWidth={1} />
      {/* the letter inside */}
      <g className={s.envLetter}>
        <path d="M72,98C150,95 250,95 328,98L326,250H74Z" fill="#F8EEDB" />
        <g stroke="#C9B08A" strokeOpacity={0.55} strokeWidth={1} strokeLinecap="round">
          <path d="M96,120H296M96,136H304M96,152H262" />
        </g>
        <path d={sparkle(308, 118, 4, 1.4)} fill="#D9BC83" />
      </g>
      {/* pocket */}
      <path d={POCKET} fill={url('front')} />
      <path d="M38,94C92,140 148,172 200,182C252,172 308,140 362,94" fill="none" stroke="#E8DDF5" strokeOpacity={0.55} strokeWidth={1.2} />
      <path d="M37,264C90,226 140,200 176,190M363,264C310,226 260,200 224,190" fill="none" stroke="#8466AE" strokeOpacity={0.45} strokeWidth={1} />
      {/* small gold heart stamp on the pocket, lower right */}
      <path d="M318,244C312,239.6 308.6,236.4 309,232.6C309.2,230 311.2,228.4 313.4,228.6C315,228.8 316.6,229.8 317.4,231.4C318.4,229.8 320,228.8 321.6,228.8C324,228.8 326,230.6 325.8,233C325.6,236.6 322,239.6 318,244Z" fill={url('foil')} opacity={0.9} />
      {/* flap closed */}
      <path className={s.flapFront} d={FLAP_DOWN} fill={url('flap')} />
      <path className={s.flapFront} d="M38,92C80,126 138,160 200,170C262,160 320,126 362,92" fill="none" stroke="#7C5FA6" strokeOpacity={0.5} strokeWidth={1.2} />
      {/* ribbon: wraps the envelope and ties a soft bow over the seal */}
      <g className={s.envTie}>
        <path d="M37,196C90,186 150,178 188,172C190,178 190,184 188,188C150,192 90,200 37,212Z" fill="#D9A9C4" />
        <path d="M363,182C310,176 252,172 212,172C210,178 210,184 212,188C252,188 310,192 363,198Z" fill="#D9A9C4" />
        <path d="M37,204C90,194 150,186 188,180M363,190C310,184 252,180 212,180" fill="none" stroke="#B5809D" strokeOpacity={0.6} strokeWidth={1} />
        {/* bow loops, deliberately uneven */}
        <path d="M196,170C178,146 150,140 144,154C138,168 166,178 194,178Z" fill="#E2B8CE" stroke="#B5809D" strokeWidth={1} />
        <path d="M204,172C218,150 246,146 252,160C258,174 232,182 206,180Z" fill="#D9A9C4" stroke="#B5809D" strokeWidth={1} />
        <path d="M190,180C182,200 170,214 160,232L172,226L174,238C184,220 194,202 198,182Z" fill="#D9A9C4" stroke="#B5809D" strokeWidth={0.8} />
        <path d="M206,182C214,198 230,210 244,222L232,222L236,234C222,222 208,206 200,184Z" fill="#CC97B4" stroke="#B5809D" strokeWidth={0.8} />
        <path d="M160,152C166,154 176,160 186,168M240,156C232,160 222,166 212,172" fill="none" stroke="#B5809D" strokeOpacity={0.55} strokeWidth={1} />
      </g>
      <g className={s.envSeal}>
        <svg x={172} y={148} width={56} height={56} viewBox="0 0 96 96" overflow="visible">
          <WaxSealBody mode={mode} />
        </svg>
      </g>
    </svg>
  );
}
