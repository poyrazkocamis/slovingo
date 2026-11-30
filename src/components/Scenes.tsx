/**
 * Region illustrations for the journey map. 375×190 grid, flat layered shapes,
 * each colour with base / shadow / highlight. Original drawings: not traced from photos.
 */
import type { RegionId } from '../content/types';

const W = 375;
const H = 190;

function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 20 a14 14 0 0 1 14-14 a18 18 0 0 1 32-2 a13 13 0 0 1 22 10 a8 8 0 0 1 0 6Z" fill="#fff" />
      <path d="M0 20h68a8 8 0 0 1-2 4H4a6 6 0 0 1-4-4Z" fill="#e3f1f1" />
    </g>
  );
}

function House({ x, y, w = 22, h = 20, wall = '#fff1db', roof = '#ff7a59', roofS = '#d9563a' }: { x: number; y: number; w?: number; h?: number; wall?: string; roof?: string; roofS?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="0" y="0" width={w} height={h} rx="2" fill={wall} />
      <rect x={w * 0.62} y="0" width={w * 0.38} height={h} fill="#000" opacity="0.06" />
      <path d={`M-3 1 L${w / 2} ${-h * 0.6} L${w + 3} 1Z`} fill={roof} />
      <path d={`M${w / 2} ${-h * 0.6} L${w + 3} 1 L${w / 2} 1Z`} fill={roofS} />
      <rect x={w * 0.36} y={h * 0.5} width={w * 0.28} height={h * 0.5} rx={w * 0.14} fill="#17343d" opacity="0.55" />
    </g>
  );
}

function Ljubljana() {
  return (
    <g>
      <rect width={W} height={H} fill="#d9f3f1" />
      <Cloud x={30} y={28} s={0.9} />
      <Cloud x={270} y={18} s={0.7} />
      {/* distant alps */}
      <path d="M0 120 L50 78 L80 98 L130 60 L180 104 L230 70 L290 112 L340 80 L375 100 V190 H0Z" fill="#b9e2de" />
      <path d="M130 60 L146 74 L136 76 L130 70 L122 78 L116 74Z M230 70 L244 82 L236 84 L230 78 L222 84 L218 82Z" fill="#fff" />
      {/* castle hill */}
      <path d="M90 190 C110 120 150 96 200 96 C250 96 290 120 310 190Z" fill="#3cc062" />
      <path d="M200 96 C250 96 290 120 310 190 H262 C262 140 240 108 200 96Z" fill="#24934a" />
      <circle cx="140" cy="140" r="10" fill="#24934a" />
      <circle cx="158" cy="128" r="8" fill="#24934a" />
      <circle cx="250" cy="134" r="9" fill="#1f7f40" />
      {/* castle */}
      <rect x="168" y="70" width="64" height="30" rx="3" fill="#f0e3cf" />
      <rect x="208" y="70" width="24" height="30" fill="#e0cfb4" />
      <rect x="182" y="40" width="22" height="60" rx="3" fill="#f0e3cf" />
      <rect x="196" y="40" width="8" height="60" fill="#e0cfb4" />
      <path d="M182 40 h22 v-4 h-4 v4 h-5 v-4 h-4 v4 h-5 v-4 h-4Z" fill="#f0e3cf" />
      <path d="M193 36 V18" stroke="#17343d" strokeWidth="2" />
      <path d="M193 18 L208 22 L193 26Z" fill="#12b3ae" />
      <path d="M168 70 h64 v-4 h-6 v4 h-6 v-4 h-6 v4 h-6 v-4 h-6 v4 h-6 v-4 h-6 v4 h-6 v-4 h-6 v4 h-4 v-4 h-6Z" fill="#f0e3cf" />
      <rect x="188" y="56" width="8" height="10" rx="4" fill="#17343d" opacity="0.7" />
      {/* river + houses */}
      <path d="M0 168 C80 158 140 176 200 170 C260 164 320 172 375 166 V190 H0Z" fill="#12b3ae" />
      <path d="M30 176 h40 M150 180 h30 M270 176 h44" stroke="#c6f1ee" strokeWidth="3" strokeLinecap="round" />
      <House x={16} y={146} />
      <House x={44} y={150} w={18} h={16} roof="#ffbd2e" roofS="#e0930a" />
      <House x={318} y={146} w={24} />
      <House x={346} y={150} w={18} h={16} wall="#ffe2e0" />
    </g>
  );
}

function Bled() {
  return (
    <g>
      <rect width={W} height={H} fill="#e1f0ff" />
      <Cloud x={250} y={24} s={0.8} />
      {/* julian alps */}
      <path d="M0 110 L60 46 L100 80 L150 30 L200 84 L250 50 L310 96 L375 60 V190 H0Z" fill="#9fc3e8" />
      <path d="M150 30 L170 52 L160 50 L150 58 L140 50 L132 50Z M60 46 L76 62 L68 60 L60 66 L52 58Z M250 50 L266 66 L258 64 L250 70 L242 64 L236 64Z" fill="#fff" />
      <path d="M150 30 L200 84 L170 84Z" fill="#83add8" opacity="0.6" />
      {/* forest band */}
      <path d="M0 120 C40 106 80 116 120 108 C170 100 220 112 260 104 C300 98 340 110 375 104 V150 H0Z" fill="#24934a" />
      {[20, 46, 74, 280, 306, 334, 360].map((x, i) => (
        <path key={x} d={`M${x} ${118 - (i % 2) * 6} l10 -26 l10 26Z`} fill={i % 2 ? '#1f7f40' : '#3cc062'} />
      ))}
      {/* castle on the cliff (right) */}
      <path d="M300 108 L300 74 L336 74 L344 108Z" fill="#8a9aa0" />
      <path d="M326 74 L336 74 L344 108 L330 108Z" fill="#6f8086" />
      <rect x="306" y="56" width="30" height="20" rx="2" fill="#f0e3cf" />
      <path d="M306 56 L321 44 L336 56Z" fill="#ff7a59" />
      {/* lake */}
      <path d="M0 140 C60 132 120 138 190 136 C260 134 320 140 375 134 V190 H0Z" fill="#12b3ae" />
      <path d="M0 160 C80 156 160 162 240 158 C300 156 340 160 375 158 V190 H0Z" fill="#0a8783" />
      <path d="M40 150 h30 M240 172 h40 M120 176 h24" stroke="#c6f1ee" strokeWidth="3" strokeLinecap="round" />
      {/* island with church */}
      <ellipse cx="170" cy="146" rx="46" ry="10" fill="#3cc062" />
      <ellipse cx="176" cy="148" rx="38" ry="7" fill="#24934a" />
      <circle cx="140" cy="138" r="8" fill="#24934a" />
      <circle cx="200" cy="138" r="7" fill="#3cc062" />
      <rect x="156" y="116" width="30" height="24" rx="2" fill="#fff" />
      <path d="M152 118 L171 102 L190 118Z" fill="#ff7a59" />
      <rect x="180" y="92" width="12" height="46" rx="2" fill="#fff" />
      <rect x="186" y="92" width="6" height="46" fill="#e8eef0" />
      <path d="M178 94 L186 70 L194 94Z" fill="#ff7a59" />
      <path d="M186 70 L194 94 L186 94Z" fill="#d9563a" />
      <rect x="183" y="100" width="6" height="8" rx="3" fill="#17343d" opacity="0.6" />
      {/* pletna boat */}
      <path d="M60 168 h44 l-6 8 h-32Z" fill="#c7772b" />
      <path d="M68 168 v-12 h28 v12" fill="none" stroke="#ff5c5c" strokeWidth="3" />
      <path d="M64 156 h36" stroke="#ff5c5c" strokeWidth="5" strokeLinecap="round" />
    </g>
  );
}

function Piran() {
  return (
    <g>
      <rect width={W} height={H} fill="#fff3dc" />
      <circle cx="320" cy="44" r="22" fill="#ffbd2e" />
      <circle cx="320" cy="44" r="14" fill="#ffd56a" />
      <Cloud x={40} y={30} s={0.8} />
      {/* sea */}
      <path d="M0 120 H375 V190 H0Z" fill="#3a8ef0" />
      <path d="M0 150 C80 146 160 152 240 148 C300 146 340 150 375 148 V190 H0Z" fill="#2568c4" />
      <path d="M30 132 h30 M280 136 h40 M200 170 h40 M70 176 h30" stroke="#dbeafe" strokeWidth="3" strokeLinecap="round" />
      {/* peninsula */}
      <path d="M90 130 C110 100 170 92 230 96 C270 98 300 110 320 130Z" fill="#f2d3a0" />
      <path d="M230 96 C270 98 300 110 320 130 H280 C276 116 260 104 230 96Z" fill="#dcb67a" />
      {/* houses */}
      <House x={116} y={104} w={20} h={20} wall="#ffe2c4" roof="#ff7a59" roofS="#d9563a" />
      <House x={140} y={100} w={22} h={24} wall="#fff1db" />
      <House x={190} y={102} w={22} h={22} wall="#ffd9a8" />
      <House x={216} y={106} w={20} h={18} wall="#fff1db" roof="#ff8a1f" roofS="#d9650a" />
      <House x={240} y={108} w={22} h={16} wall="#ffe2e0" />
      {/* bell tower */}
      <rect x="168" y="44" width="16" height="80" rx="2" fill="#f0e3cf" />
      <rect x="177" y="44" width="7" height="80" fill="#e0cfb4" />
      <rect x="170" y="56" width="12" height="10" rx="6" fill="#17343d" opacity="0.6" />
      <path d="M166 46 L176 22 L186 46Z" fill="#ff7a59" />
      <path d="M176 22 L186 46 L176 46Z" fill="#d9563a" />
      <circle cx="176" cy="19" r="3" fill="#ffbd2e" />
      {/* lighthouse tip */}
      <rect x="304" y="110" width="10" height="22" rx="2" fill="#fff" />
      <rect x="302" y="104" width="14" height="8" rx="2" fill="#ff5c5c" />
      {/* sailboat */}
      <path d="M40 150 h40 l-6 8 h-28Z" fill="#fff" />
      <path d="M60 148 V112 L80 146Z" fill="#fff" />
      <path d="M58 148 V118 L42 146Z" fill="#ffbd2e" />
    </g>
  );
}

function Maribor() {
  return (
    <g>
      <rect width={W} height={H} fill="#e6f6dc" />
      <Cloud x={200} y={20} s={0.85} />
      {/* pohorje hills */}
      <path d="M0 100 C60 60 120 56 190 74 C250 88 310 60 375 70 V190 H0Z" fill="#3cc062" />
      <path d="M190 74 C250 88 310 60 375 70 V120 C320 100 260 100 190 74Z" fill="#24934a" />
      {[30, 60, 330, 352].map((x) => (
        <path key={x} d={`M${x} 92 l8 -22 l8 22Z`} fill="#1f7f40" />
      ))}
      {/* vineyard rows */}
      <path d="M0 120 C60 104 120 104 180 116 V150 H0Z" fill="#9fdc6a" />
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M0 ${128 + i * 9} C60 ${113 + i * 9} 120 ${113 + i * 9} 180 ${124 + i * 9}`} stroke="#5aa832" strokeWidth="4" strokeLinecap="round" fill="none" />
      ))}
      {/* cathedral + town */}
      <rect x="236" y="56" width="18" height="70" rx="2" fill="#f0e3cf" />
      <rect x="246" y="56" width="8" height="70" fill="#e0cfb4" />
      <path d="M234 58 L245 32 L256 58Z" fill="#3cc062" />
      <path d="M245 32 L256 58 L245 58Z" fill="#24934a" />
      <rect x="240" y="70" width="10" height="10" rx="5" fill="#17343d" opacity="0.6" />
      <House x={204} y={106} w={24} h={22} />
      <House x={262} y={104} w={22} h={24} wall="#ffe2e0" />
      <House x={290} y={108} w={26} h={20} wall="#fff1db" roof="#ffbd2e" roofS="#e0930a" />
      <House x={322} y={110} w={22} h={18} />
      {/* Drava */}
      <path d="M0 150 C80 142 160 156 240 150 C300 146 340 152 375 148 V190 H0Z" fill="#12b3ae" />
      <path d="M40 168 h40 M200 176 h30 M300 166 h40" stroke="#c6f1ee" strokeWidth="3" strokeLinecap="round" />
      {/* old bridge */}
      <path d="M90 146 H290 V154 H90Z" fill="#c9b79c" />
      {[110, 150, 190, 230, 270].map((x) => (
        <path key={x} d={`M${x - 16} 154 a16 14 0 0 1 32 0 V170 h-4 a12 11 0 0 0 -24 0 h-4Z`} fill="#b3a083" />
      ))}
      {/* home flag */}
      <path d="M346 70 V40" stroke="#17343d" strokeWidth="2.5" />
      <path d="M346 40 L366 46 L346 52Z" fill="#ffbd2e" />
    </g>
  );
}

const SCENES: Record<RegionId, () => React.ReactElement> = { ljubljana: Ljubljana, bled: Bled, piran: Piran, maribor: Maribor };

// Illustrated scenes (src/assets/scenes/<region>.webp, 375:190) replace the SVG drawings when present.
const ART = import.meta.glob('../assets/scenes/*.webp', { eager: true, import: 'default' }) as Record<string, string>;

export function Scene({ region }: { region: RegionId }) {
  const art = ART[`../assets/scenes/${region}.webp`];
  if (art) return <img src={art} alt="" aria-hidden draggable={false} style={{ display: 'block', width: '100%', aspectRatio: `${W} / ${H}`, objectFit: 'cover' }} />;
  const S = SCENES[region];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" preserveAspectRatio="xMidYMid slice" style={{ display: 'block', aspectRatio: `${W} / ${H}` }} aria-hidden>
      <S />
    </svg>
  );
}

export const REGION_NAMES: Record<RegionId, string> = {
  ljubljana: 'Ljubljana',
  bled: 'Bled',
  piran: 'Piran',
  maribor: 'Maribor',
};
