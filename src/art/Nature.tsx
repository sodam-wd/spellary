/**
 * A06 Nature: moon, star, cloud, plant, constellation (256x256 each).
 * Restrained light: halos stay small and soft, no neon.
 */
import { a11yProps, sparkle, useArtIds, wobblyLoop, type ArtBaseProps } from './_util';
import s from './art.module.css';

export interface NatureProps extends ArtBaseProps {
  size?: number;
}

export interface MoonProps extends NatureProps {
  phase?: 'full' | 'crescent' | 'gibbous';
}

export function Moon({ className, size = 256, title, phase = 'full' }: MoonProps) {
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <radialGradient id={id('halo')}>
          <stop offset="0.55" stopColor="#E8DDF5" stopOpacity="0.22" />
          <stop offset="1" stopColor="#E8DDF5" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('disk')} cx="0.62" cy="0.34" r="0.75">
          <stop offset="0" stopColor="#FFFBF2" />
          <stop offset="0.55" stopColor="#F1E8DA" />
          <stop offset="1" stopColor="#CFC1DF" />
        </radialGradient>
        <mask id={id('phase')}>
          <rect width="256" height="256" fill="#fff" />
          {phase === 'crescent' && <circle cx="104" cy="112" r="70" fill="#000" />}
          {phase === 'gibbous' && <ellipse cx="66" cy="128" rx="40" ry="80" fill="#000" />}
        </mask>
      </defs>
      <circle cx="128" cy="128" r="122" fill={url('halo')} />
      <g mask={url('phase')}>
        <path d={wobblyLoop(128, 128, 76, 76, 0.006, 9, 16)} fill={url('disk')} />
        {/* maria: soft irregular patches */}
        <g fill="#B9A9CF" opacity={0.32}>
          <path d="M98,96C108,88 124,90 128,100C132,110 120,120 108,118C96,116 90,104 98,96Z" />
          <path d="M140,150C150,144 166,148 168,160C170,170 158,178 146,174C136,170 132,156 140,150Z" />
          <path d="M150,96C156,92 164,95 164,102C163,108 156,110 151,107C147,104 146,99 150,96Z" />
          <path d="M100,152C104,148 110,150 110,155C110,160 104,162 100,159C97,157 97,154 100,152Z" />
        </g>
        <g fill="none" stroke="#A796BE" strokeOpacity={0.35} strokeWidth={1.2}>
          <circle cx="174" cy="124" r="5" />
          <circle cx="120" cy="178" r="3.5" />
        </g>
      </g>
    </svg>
  );
}

export function Star({ className, size = 256, title }: NatureProps) {
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <radialGradient id={id('g')}>
          <stop offset="0" stopColor="#F4E5BC" stopOpacity="0.35" />
          <stop offset="1" stopColor="#F4E5BC" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('b')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFBF0" />
          <stop offset="0.6" stopColor="#F1DFB2" />
          <stop offset="1" stopColor="#D9BC83" />
        </linearGradient>
      </defs>
      <circle cx="128" cy="128" r="70" fill={url('g')} />
      <path d={sparkle(128, 128, 54, 1.5, 0.12)} fill={url('b')} />
      <path d={sparkle(128, 128, 22, 1, 0.2)} fill="#FFFDF6" transform="rotate(45 128 128)" opacity={0.7} />
      <path d={sparkle(186, 70, 9, 1.35)} fill="#F1DFB2" opacity={0.85} />
      <circle cx="74" cy="186" r="3" fill="#F1DFB2" opacity={0.6} />
    </svg>
  );
}

export function Cloud({ className, size = 256, title }: NatureProps) {
  const { id, url } = useArtIds();
  const outline =
    'M52,170C30,170 22,146 40,136C36,114 60,100 78,110C84,84 120,74 140,92C150,70 192,72 198,104C222,102 236,124 224,142C236,156 222,176 204,170C180,182 80,184 52,170Z';
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={id('c')} x1="0.8" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#6A5788" />
          <stop offset="0.6" stopColor="#433657" />
          <stop offset="1" stopColor="#302640" />
        </linearGradient>
      </defs>
      <path d={outline} fill={url('c')} opacity={0.92} />
      {/* moonlit rim, upper right only */}
      <path d="M140,92C150,70 192,72 198,104C222,102 236,124 224,142" fill="none" stroke="#D8CBEA" strokeOpacity={0.65} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M78,110C84,84 120,74 140,92" fill="none" stroke="#D8CBEA" strokeOpacity={0.3} strokeWidth={1.6} strokeLinecap="round" />
      <path d="M70,160C110,166 160,166 200,158" fill="none" stroke="#17182E" strokeOpacity={0.25} strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}

export function Plant({ className, size = 256, title }: NatureProps) {
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={id('pot')} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#B07A72" />
          <stop offset="0.5" stopColor="#8E5A58" />
          <stop offset="1" stopColor="#5C3A3F" />
        </linearGradient>
        <linearGradient id={id('leaf')} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C4DBC9" />
          <stop offset="0.5" stopColor="#A5C6AD" />
          <stop offset="1" stopColor="#5E8670" />
        </linearGradient>
      </defs>
      <ellipse cx="122" cy="236" rx="56" ry="7" fill="#17182E" opacity={0.3} />
      {/* stems lean right toward the window */}
      <g fill="none" stroke="#5E8670" strokeWidth={2.4} strokeLinecap="round">
        <path d="M120,170C118,140 126,110 148,82" />
        <path d="M122,172C108,150 92,140 72,136" />
        <path d="M126,170C140,150 162,140 190,138" />
        <path d="M118,172C116,190 100,206 82,220C74,226 70,234 72,242" />
      </g>
      <g fill={url('leaf')} stroke="#4E705D" strokeWidth={0.8}>
        <path d="M148,82C150,64 164,52 182,50C180,68 166,80 148,82Z" />
        <path d="M136,106C128,92 132,78 142,70C148,84 146,98 136,106Z" />
        <path d="M72,136C60,124 44,122 34,128C44,140 60,142 72,136Z" />
        <path d="M96,140C92,126 82,118 70,118C72,132 82,140 96,140Z" />
        <path d="M190,138C202,128 218,128 228,136C218,146 202,146 190,138Z" />
        <path d="M164,142C168,128 180,122 192,122C188,134 178,142 164,142Z" />
        <path d="M96,206C84,206 76,214 76,222C86,222 94,216 96,206Z" />
        <path d="M80,230C70,232 64,240 66,246C74,244 80,238 80,230Z" />
      </g>
      <g fill="none" stroke="#E2EEE5" strokeOpacity={0.5} strokeWidth={0.8}>
        <path d="M150,80C160,68 170,60 180,52M70,134C58,130 46,128 38,128M192,136C204,134 214,134 224,136" />
      </g>
      {/* pot with chipped rim */}
      <path d="M86,168C110,164 140,164 162,168L156,232C136,236 112,236 92,232Z" fill={url('pot')} />
      <path d="M80,160C108,155 142,155 168,160C169,165 168,170 166,172C140,168 108,168 82,172C80,169 79,164 80,160Z" fill="#A06C68" />
      <path d="M82,160C108,156 140,156 166,160" fill="none" stroke="#E5A5AD" strokeOpacity={0.5} strokeWidth={1.2} />
      <path d="M148,172L152,176L156,171" fill="none" stroke="#5C3A3F" strokeWidth={1} />
      <path d="M148,184C150,200 150,214 147,226" fill="none" stroke="#E5A5AD" strokeOpacity={0.3} strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}

/* An original constellation: a quill dipping into a crescent. */
const CONST_STARS: [number, number, number][] = [
  [44, 196, 5],
  [82, 160, 3.4],
  [118, 132, 4],
  [150, 96, 3],
  [188, 64, 6],
  [206, 108, 2.8],
  [176, 150, 3.6],
  [130, 182, 2.6],
];

export function Constellation({ className, size = 256, title }: NatureProps) {
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <path
        d="M44,196L82,160L118,132L150,96L188,64M188,64L206,108L176,150L130,182L118,132"
        fill="none"
        stroke="#B49AD8"
        strokeOpacity={0.45}
        strokeWidth={1}
        strokeDasharray="3 4"
        strokeLinecap="round"
      />
      <g fill="#F1E6CC">
        {CONST_STARS.map(([x, y, r], i) =>
          r >= 4 ? (
            <path key={i} className={s.twinkle} d={sparkle(x, y, r, 1.4)} />
          ) : (
            <circle key={i} cx={x} cy={y} r={r * 0.55} opacity={0.85} />
          ),
        )}
      </g>
      <circle cx="226" cy="40" r="1" fill="#F1E6CC" opacity={0.5} />
      <circle cx="30" cy="120" r="1.2" fill="#F1E6CC" opacity={0.4} />
    </svg>
  );
}
