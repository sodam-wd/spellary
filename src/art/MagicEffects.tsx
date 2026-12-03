/**
 * A07 Magic effects (320x320): a few uneven sparkles, a tapering light
 * trail, and a soft contact shadow. Kept deliberately quiet (D71).
 * Sparkles twinkle only when `animate` is true and reduced motion is off.
 */
import { a11yProps, sparkle, useArtIds, type ArtBaseProps } from './_util';
import s from './art.module.css';

export interface EffectProps extends ArtBaseProps {
  size?: number;
}

const SPARKS: [number, number, number, number][] = [
  // x, y, radius, stretch
  [92, 104, 14, 1.5],
  [214, 70, 8, 1.35],
  [246, 188, 11, 1.45],
  [130, 232, 5.5, 1.3],
  [60, 196, 4, 1.25],
  [178, 146, 3.2, 1.2],
];

export interface SparklesProps extends EffectProps {
  animate?: boolean;
  color?: string;
}

export function Sparkles({ className, size = 320, title, animate = true, color = '#F1E2BC' }: SparklesProps) {
  return (
    <svg viewBox="0 0 320 320" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <g fill={color}>
        {SPARKS.map(([x, y, r, k], i) => (
          <path key={i} className={animate ? s.twinkle : undefined} d={sparkle(x, y, r, k)} opacity={0.9 - i * 0.07} />
        ))}
        <circle cx="150" cy="60" r="1.6" opacity={0.6} />
        <circle cx="270" cy="250" r="1.3" opacity={0.5} />
        <circle cx="40" cy="140" r="1.1" opacity={0.45} />
      </g>
    </svg>
  );
}

export function LightTrail({ className, size = 320, title }: EffectProps) {
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 320 320" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={id('t')} x1="30" y1="280" x2="270" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#B49AD8" stopOpacity="0" />
          <stop offset="0.55" stopColor="#B49AD8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#F4EEFB" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      {/* tapered ribbon of light: a filled shape, wider at the head */}
      <path
        d="M30,282C70,250 92,196 140,170C186,146 230,124 264,52C268,60 270,66 268,72C238,140 196,164 150,186C104,208 76,256 30,282Z"
        fill={url('t')}
      />
      <path d="M40,276C90,230 110,190 160,170C200,154 240,120 262,62" fill="none" stroke="#F4EEFB" strokeOpacity={0.4} strokeWidth={1} />
      <path d={sparkle(266, 56, 10, 1.45)} fill="#F4EEFB" />
      <g fill="#E8DDF5">
        <circle cx="210" cy="140" r="1.8" opacity={0.7} />
        <circle cx="120" cy="214" r="1.4" opacity={0.5} />
        <circle cx="244" cy="118" r="1.2" opacity={0.6} />
        <circle cx="86" cy="226" r="1" opacity={0.4} />
      </g>
    </svg>
  );
}

export function SoftShadow({ className, size = 320, title }: EffectProps) {
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 320 320" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <radialGradient id={id('s')} cx="0.46" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#0D0E1C" stopOpacity="0.5" />
          <stop offset="0.6" stopColor="#0D0E1C" stopOpacity="0.2" />
          <stop offset="1" stopColor="#0D0E1C" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* offset to the lower left, away from the moon */}
      <ellipse cx="148" cy="170" rx="140" ry="44" fill={url('s')} />
    </svg>
  );
}
