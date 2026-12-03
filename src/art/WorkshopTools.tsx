/**
 * A03 Workshop tools, each 256x256. Key light comes from the upper right
 * (moon window) across all objects; shadows fall to the lower left.
 *
 * MagicCircle coordinate system (for the 9-point editor drawn on top):
 *   viewBox 0 0 256 256, centre (128,128); RUNE_NODE_POSITIONS radius 1 = 96.
 *   node i = (128 + 96*x_i, 128 + 96*y_i)  -> runeNodePoint(i)
 * The circle deliberately has NO marks at node positions so decorative
 * ornament cannot be mistaken for input nodes. Ornaments sit at the 22.5°
 * offsets between nodes and outside r=104 / inside r=60 only.
 * Line colours are overridable: --art-circle-line, --art-circle-soft.
 */
import { RUNE_NODE_POSITIONS } from '../domain/types';
import { a11yProps, sparkle, useArtIds, wobblyLoop, type ArtBaseProps } from './_util';

export interface ToolProps extends ArtBaseProps {
  size?: number;
}

export const MAGIC_CIRCLE = { size: 256, cx: 128, cy: 128, r: 96 } as const;

export function runeNodePoint(i: number): { x: number; y: number } {
  const p = RUNE_NODE_POSITIONS[i] ?? RUNE_NODE_POSITIONS[8];
  return { x: MAGIC_CIRCLE.cx + p.x * MAGIC_CIRCLE.r, y: MAGIC_CIRCLE.cy + p.y * MAGIC_CIRCLE.r };
}

const LINE = 'var(--art-circle-line, #D9BC83)';
const SOFT = 'var(--art-circle-soft, #B49AD8)';

/* Eight different little inscriptions between the nodes (never repeated). */
const INSCRIPTIONS = [
  'M-4,-3C-1,-6 2,-6 4,-3M0,-5V4',
  'M-4,3L0,-4L4,3',
  'M-3,-4C3,-4 3,4 -3,4',
  'M-4,0H4M-2,-4L2,4',
  'M0,-4.5C3,-2 3,2 0,4.5C-3,2 -3,-2 0,-4.5Z',
  'M-4,-4L4,4M-4,4L-1,1',
  'M-4,2C-2,-3 2,-3 4,2M-1,4H1',
  'M-3,-4V4M-3,0C0,-3 3,-1 3,2',
];

export function MagicCircle({ className, size = 256, title }: ToolProps) {
  const { cx, cy } = MAGIC_CIRCLE;
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <radialGradient id={id('wash')} cx="0.62" cy="0.36" r="0.6">
          <stop offset="0" stopColor="#B49AD8" stopOpacity="0.16" />
          <stop offset="1" stopColor="#B49AD8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={120} fill={url('wash')} />
      {/* outer double ring, hand-inked */}
      <path d={wobblyLoop(cx, cy, 118, 118, 0.008, 3, 18)} fill="none" stroke={LINE} strokeWidth={1.8} opacity={0.85} />
      <path d={wobblyLoop(cx, cy, 111, 111, 0.006, 11, 18)} fill="none" stroke={LINE} strokeWidth={0.9} opacity={0.6} />
      {/* the node ring itself: faint, so arcs between neighbours read clearly */}
      <circle cx={cx} cy={cy} r={96} fill="none" stroke={SOFT} strokeWidth={1} opacity={0.35} strokeDasharray="1 5" strokeLinecap="round" />
      {/* inner ring */}
      <path d={wobblyLoop(cx, cy, 58, 58, 0.012, 5, 12)} fill="none" stroke={SOFT} strokeWidth={0.9} opacity={0.4} />
      {/* inscriptions between nodes, on the band r = 104..111 */}
      <g fill="none" stroke={LINE} strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" opacity={0.75}>
        {INSCRIPTIONS.map((d, i) => {
          const a = (-90 + 22.5 + 45 * i) * (Math.PI / 180);
          const x = cx + Math.cos(a) * 106;
          const y = cy + Math.sin(a) * 106;
          const deg = -90 + 22.5 + 45 * i + 90;
          return <path key={i} d={d} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${deg.toFixed(1)}) scale(0.9)`} />;
        })}
      </g>
      {/* asymmetric accents: a crescent riding the upper-right rim, a sprig low left */}
      <path
        d="M209,47C200,44 191,48 188,56C186,63 190,70 196,72C192,67 192,60 196,55C199,51 204,48 209,47Z"
        fill={LINE}
        opacity={0.85}
      />
      <path d={sparkle(213, 64, 3.4, 1.45)} fill={LINE} opacity={0.9} />
      <g fill="none" stroke={SOFT} strokeWidth={1.3} strokeLinecap="round" opacity={0.7}>
        <path d="M36,206C44,200 50,196 58,194" />
        <path d="M44,201C42,195 44,190 49,188C50,194 48,198 44,201Z" fill={SOFT} fillOpacity={0.25} />
        <path d="M52,196C55,191 60,190 64,192C61,196 57,197 52,196Z" fill={SOFT} fillOpacity={0.25} />
      </g>
      <circle cx="30" cy="96" r="1.4" fill={LINE} opacity={0.6} />
      <circle cx="236" cy="168" r="1.1" fill={LINE} opacity={0.5} />
    </svg>
  );
}

export function Quill({ className, size = 256, title }: ToolProps) {
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={id('vane')} x1="70" y1="200" x2="210" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#E9DCC4" />
          <stop offset="0.55" stopColor="#F8EEDB" />
          <stop offset="1" stopColor="#C9B5E4" />
        </linearGradient>
        <linearGradient id={id('nib')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F1DFB2" />
          <stop offset="0.5" stopColor="#D9BC83" />
          <stop offset="1" stopColor="#8F7040" />
        </linearGradient>
      </defs>
      {/* cast shadow on the desk, down-left */}
      <path d="M40,232C80,224 140,190 190,150" fill="none" stroke="#17182E" strokeOpacity={0.18} strokeWidth={9} strokeLinecap="round" />
      {/* vane: wider and ragged on the outer edge, a few natural splits */}
      <path
        d="M214,22C186,28 152,46 128,74C110,95 98,118 92,140C90,150 90,158 92,164C104,158 116,150 126,140L120,138L134,132C150,118 166,100 178,80L170,80L184,70C196,54 208,38 214,22Z"
        fill={url('vane')}
      />
      <path
        d="M214,22C206,40 196,58 184,70M178,80C166,100 150,118 134,132M126,140C116,150 104,158 92,164"
        fill="none"
        stroke="#B49AD8"
        strokeOpacity={0.55}
        strokeWidth={1.2}
      />
      <path d="M214,22C186,28 152,46 128,74C110,95 98,118 92,140" fill="none" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.4} />
      {/* barbs */}
      <g fill="none" stroke="#9C86BE" strokeOpacity={0.45} strokeWidth={0.8} strokeLinecap="round">
        <path d="M188,48L176,46M178,58L162,58M166,72L150,74M154,88L138,92M144,102L126,108M134,118L114,124M124,132L106,140" />
        <path d="M190,52L200,48M180,64L192,62M168,80L180,82M158,96L168,100M146,112L154,118M136,126L142,134" />
      </g>
      {/* shaft */}
      <path d="M216,20C180,60 140,110 104,156C88,176 76,192 64,208" fill="none" stroke="#EADBBF" strokeWidth={3.2} strokeLinecap="round" />
      <path d="M216,20C180,60 140,110 104,156" fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={1} strokeLinecap="round" />
      {/* nib */}
      <path d="M70,198L58,214C54,220 50,226 46,232C52,228 58,224 63,219L78,206Z" fill={url('nib')} stroke="#7A5D33" strokeWidth={0.8} strokeLinejoin="round" />
      <path d="M52,226L64,212" stroke="#5B4428" strokeWidth={0.8} />
      <path d="M46,232C48,231 49.5,230 50.5,229" stroke="#17182E" strokeWidth={2.2} strokeLinecap="round" />
      <circle cx="44" cy="236" r="2.2" fill="#2A2238" />
    </svg>
  );
}

export function InkBottle({ className, size = 256, title }: ToolProps) {
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={id('glass')} x1="70" y1="0" x2="190" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#151427" />
          <stop offset="0.55" stopColor="#2B2342" />
          <stop offset="0.85" stopColor="#4B3D68" />
          <stop offset="1" stopColor="#2B2342" />
        </linearGradient>
        <linearGradient id={id('cork')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6B4E3D" />
          <stop offset="0.7" stopColor="#A57E5E" />
          <stop offset="1" stopColor="#7E5E47" />
        </linearGradient>
        <linearGradient id={id('label')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#D8C29C" />
          <stop offset="0.6" stopColor="#F8EEDB" />
          <stop offset="1" stopColor="#E6D3B0" />
        </linearGradient>
      </defs>
      <ellipse cx="116" cy="228" rx="78" ry="12" fill="#17182E" opacity={0.28} />
      {/* bottle: squat, a touch wider on the left shoulder */}
      <path
        d="M108,112C108,104 106,100 104,98H152C150,100 148,104 148,112C176,120 196,140 196,172C196,206 176,226 128,226C80,226 60,206 60,172C60,140 80,120 108,112Z"
        fill={url('glass')}
        stroke="#0F0E1E"
        strokeWidth={1.2}
      />
      {/* ink level and depth */}
      <path d="M64,170C88,164 110,172 128,168C150,164 172,166 192,170C192,204 174,222 128,222C82,222 64,204 64,170Z" fill="#0E0D1C" opacity={0.65} />
      <path d="M66,170C90,165 110,172 128,168C150,164 172,166 190,170" fill="none" stroke="#7F68A6" strokeOpacity={0.5} strokeWidth={1.2} />
      {/* moonlight reflections on the glass (upper right) */}
      <path d="M168,134C182,146 188,160 188,176" fill="none" stroke="#E8DDF5" strokeOpacity={0.55} strokeWidth={4} strokeLinecap="round" />
      <path d="M180,190C179,196 177,200 174,204" fill="none" stroke="#E8DDF5" strokeOpacity={0.35} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M140,108V100" stroke="#E8DDF5" strokeOpacity={0.5} strokeWidth={2} strokeLinecap="round" />
      {/* label, slightly crooked */}
      <path d="M86,150C108,146 146,145 170,149L168,184C146,181 110,181 88,186Z" fill={url('label')} transform="rotate(-3 128 166)" />
      <g transform="rotate(-3 128 166)" fill="none" stroke="#59404B" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M112,160C118,156 124,158 126,164C128,170 134,172 140,168" />
        <path d="M120,174C126,172 134,172 142,174" strokeWidth={1} opacity={0.6} />
        <path d={sparkle(149, 159, 3, 1.4)} fill="#D9BC83" stroke="none" />
      </g>
      {/* lip and cork */}
      <path d="M100,98C100,94 104,92 108,92H148C152,92 156,94 156,98C150,101 106,101 100,98Z" fill="#3B3152" />
      <path d="M108,92L106,62C106,57 112,54 128,54C144,54 150,57 150,62L148,92Z" fill={url('cork')} />
      <path d="M106,62C110,66 146,66 150,62" fill="none" stroke="#C49C78" strokeWidth={1.2} />
      <g fill="#4E382B" opacity={0.6}>
        <circle cx="118" cy="74" r="1.4" />
        <circle cx="134" cy="82" r="1.1" />
        <circle cx="140" cy="70" r="1.2" />
        <circle cx="124" cy="86" r="0.9" />
      </g>
    </svg>
  );
}

export function Candle({ className, size = 256, title }: ToolProps) {
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <radialGradient id={id('glow')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#F3D9A0" stopOpacity="0.32" />
          <stop offset="0.6" stopColor="#E9B98A" stopOpacity="0.08" />
          <stop offset="1" stopColor="#E9B98A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('wax')} x1="100" y1="0" x2="156" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#CDB894" />
          <stop offset="0.45" stopColor="#F8EEDB" />
          <stop offset="0.8" stopColor="#FBF4E6" />
          <stop offset="1" stopColor="#E3D2B2" />
        </linearGradient>
        <linearGradient id={id('flame')} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#B49AD8" stopOpacity="0.9" />
          <stop offset="0.25" stopColor="#FFF4DA" />
          <stop offset="0.7" stopColor="#F2CF8A" />
          <stop offset="1" stopColor="#E5A5AD" stopOpacity="0.8" />
        </linearGradient>
        <linearGradient id={id('brass')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7E6237" />
          <stop offset="0.6" stopColor="#D9BC83" />
          <stop offset="1" stopColor="#9C7C45" />
        </linearGradient>
      </defs>
      <circle cx="128" cy="62" r="62" fill={url('glow')} className="sp-candle-glow" />
      {/* brass dish */}
      <ellipse cx="124" cy="230" rx="76" ry="10" fill="#17182E" opacity={0.25} />
      <path d="M58,214C58,206 90,200 128,200C166,200 198,206 198,214C198,224 166,230 128,230C90,230 58,224 58,214Z" fill={url('brass')} />
      <path d="M66,213C70,208 96,205 128,205C160,205 186,208 190,213" fill="none" stroke="#F1DFB2" strokeOpacity={0.7} strokeWidth={1.4} />
      <path d="M190,214C202,212 212,206 214,198C215,192 210,190 206,194" fill="none" stroke="#B89A62" strokeWidth={5} strokeLinecap="round" />
      {/* wax column, burnt unevenly (higher on the right) */}
      <path d="M104,210V108C110,104 118,103 124,104C132,100 144,98 152,102V210C140,214 116,214 104,210Z" fill={url('wax')} />
      {/* drips */}
      <path d="M104,108C104,120 108,124 108,138C108,146 113,146 113,138C113,126 116,118 120,108Z" fill="#FBF4E6" />
      <path d="M140,101C140,112 144,116 143,124C142,131 148,132 148,124C148,114 150,108 152,102Z" fill="#FBF4E6" />
      <path d="M104,170C102,180 104,190 108,200C110,206 114,204 112,196C110,186 110,178 104,170Z" fill="#E9DCC4" />
      <path d="M152,190C160,196 166,202 170,208" fill="none" stroke="#F3E9D6" strokeWidth={6} strokeLinecap="round" />
      <path d="M108,138C108,146 113,146 113,138" fill="none" stroke="#CDB894" strokeWidth={1} />
      {/* wick and flame */}
      <path d="M128,103C127,98 129,94 127,90" fill="none" stroke="#2A2238" strokeWidth={2.4} strokeLinecap="round" />
      <path
        className="sp-candle-flame"
        d="M127,92C118,86 116,74 120,62C123,52 126,44 128,34C131,46 138,56 139,68C140,80 136,88 127,92Z"
        fill={url('flame')}
      />
      <path d="M127.5,88C124,84 123,78 125,72C126,68 127,64 128,60C129.5,66 132,72 131.6,78C131,84 130,86 127.5,88Z" fill="#FFFDF6" opacity={0.85} />
    </svg>
  );
}

export function Potion({ className, size = 256, title }: ToolProps) {
  const { id, url } = useArtIds();
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} className={className} {...a11yProps(title)}>
      {title && <title>{title}</title>}
      <defs>
        <radialGradient id={id('liq')} cx="0.68" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#CFE3D3" />
          <stop offset="0.45" stopColor="#A5C6AD" />
          <stop offset="1" stopColor="#4F7461" />
        </radialGradient>
        <linearGradient id={id('gl')} x1="60" y1="0" x2="196" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#B49AD8" stopOpacity="0.12" />
          <stop offset="1" stopColor="#E8DDF5" stopOpacity="0.3" />
        </linearGradient>
        <clipPath id={id('bulb')}>
          <path d="M112,104V80H144V104C176,112 194,136 194,164C194,200 164,226 128,226C92,226 62,200 62,164C62,136 80,112 112,104Z" />
        </clipPath>
      </defs>
      <ellipse cx="120" cy="232" rx="66" ry="9" fill="#17182E" opacity={0.28} />
      <g clipPath={url('bulb')}>
        <rect x="56" y="70" width="144" height="160" fill={url('gl')} />
        <path d="M56,146C80,138 100,152 128,146C156,140 176,150 200,144V232H56Z" fill={url('liq')} />
        <path d="M56,146C80,138 100,152 128,146C156,140 176,150 200,144" fill="none" stroke="#E5F0E7" strokeOpacity={0.7} strokeWidth={1.6} />
        <g fill="#EAF4EC" opacity={0.7}>
          <circle cx="102" cy="190" r="4" />
          <circle cx="118" cy="172" r="2.4" />
          <circle cx="146" cy="200" r="3" />
          <circle cx="110" cy="160" r="1.6" />
        </g>
      </g>
      <path
        d="M112,104V80H144V104C176,112 194,136 194,164C194,200 164,226 128,226C92,226 62,200 62,164C62,136 80,112 112,104Z"
        fill="none"
        stroke="#D8CDEB"
        strokeOpacity={0.75}
        strokeWidth={2}
      />
      <path d="M170,128C184,140 188,154 188,168" fill="none" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={4} strokeLinecap="round" />
      <path d="M140,86V100" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={2} strokeLinecap="round" />
      {/* lip, cork, twine and tag */}
      <path d="M106,80C106,76 110,74 114,74H142C146,74 150,76 150,80C144,83 112,83 106,80Z" fill="#D8CDEB" opacity={0.85} />
      <path d="M114,76L112,50C112,45 118,42 128,42C138,42 144,45 144,50L142,76Z" fill="#9B7656" />
      <path d="M112,50C116,54 140,54 144,50" fill="none" stroke="#C49C78" strokeWidth={1.2} />
      <path d="M110,88C118,92 138,92 146,88" fill="none" stroke="#D9A9C4" strokeWidth={3} strokeLinecap="round" />
      <path d="M146,88C156,96 160,108 166,116" fill="none" stroke="#D9A9C4" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M160,114L178,108L188,130L170,136Z" fill="#F8EEDB" stroke="#CDB48C" strokeWidth={1} transform="rotate(4 174 122)" />
      <path d={sparkle(175, 122, 3.4, 1.4)} fill="#B49AD8" />
    </svg>
  );
}
