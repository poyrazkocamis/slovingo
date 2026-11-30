/**
 * Gregor's pekarna, drawn for the adventure screen. 375×500 grid, flat layered shapes, every colour as
 * base / shadow / highlight, rounded corners, no outlines (same rules as the map's region scenes).
 * Two layers so a cast sprite can stand between them: `Back` (wall, window onto Pohorje, shelves, price board,
 * clock) and `Front` (counter with the glass vitrina, coffee machine, till, floor).
 */

const WOOD = '#e9a868';
const WOOD_S = '#c7834a';
const WOOD_L = '#f7cf9c';
const WOOD_D = '#a8693a';
const CRUST = '#d98f45';
const CRUST_S = '#b06a2c';
const CRUST_L = '#f2bd77';

/** A round loaf on a shelf: crust, a darker underside and two scored lines. */
function Loaf({ x, y, w = 34 }: { x: number; y: number; w?: number }) {
  const h = w * 0.52;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M0 0 C0 ${-h * 1.25} ${w} ${-h * 1.25} ${w} 0Z`} fill={CRUST} />
      <path d={`M${w * 0.55} ${-h * 0.93} C${w * 0.85} ${-h * 0.85} ${w} ${-h * 0.5} ${w} 0 H${w * 0.62} C${w * 0.72} ${-h * 0.4} ${w * 0.7} ${-h * 0.75} ${w * 0.55} ${-h * 0.93}Z`} fill={CRUST_S} />
      <path d={`M${w * 0.22} ${-h * 0.55} q${w * 0.1} ${-h * 0.25} ${w * 0.22} ${-h * 0.3} M${w * 0.42} ${-h * 0.42} q${w * 0.1} ${-h * 0.25} ${w * 0.22} ${-h * 0.3}`} stroke={CRUST_L} strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </g>
  );
}

/** A crescent rogljič. */
function Rogljic({ x, y, s = 1, flip }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path d="M-16 4 C-14 -10 14 -10 16 4 C10 -1 6 -2 0 -2 C-6 -2 -10 -1 -16 4Z" fill={CRUST_L} />
      <path d="M-16 4 C-14 -10 14 -10 16 4 C10 -1 6 -2 0 -2 C-6 -2 -10 -1 -16 4Z" fill={CRUST} transform="translate(0 2) scale(1 .7)" />
      <path d="M-7 -6 l2 6 M0 -8 v6 M7 -6 l-2 6" stroke={CRUST_S} strokeWidth="1.8" strokeLinecap="round" />
    </g>
  );
}

/** A coiled burek seen from above-front: a flat golden spiral. */
function Burek({ x, y, r = 19 }: { x: number; y: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="3" rx={r} ry={r * 0.5} fill={CRUST_S} />
      <ellipse cx="0" cy="0" rx={r} ry={r * 0.5} fill={CRUST} />
      <path
        d={`M0 0 c${r * 0.2} ${-r * 0.1} ${r * 0.35} ${r * 0.12} ${r * 0.18} ${r * 0.22} c${-r * 0.35} ${r * 0.18} ${-r * 0.62} ${-r * 0.1} ${-r * 0.5} ${-r * 0.3} c${r * 0.15} ${-r * 0.26} ${r * 0.72} ${-r * 0.24} ${r * 0.86} ${r * 0.06}`}
        stroke={CRUST_L}
        strokeWidth="2.8"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

export function PekarnaBack({ board }: { board?: { title: string; rows: { sl: string; price: string }[] } }) {
  return (
    <svg viewBox="0 0 375 500" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {/* wall: warm cream with soft vertical stripes */}
      <rect width="375" height="500" fill="#fff1db" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
        <rect key={i} x={12 + i * 38} y="0" width="16" height="500" fill="#fbe7c9" />
      ))}
      {/* turquoise tile band behind the counter */}
      <rect x="0" y="246" width="375" height="60" fill="#c6f1ee" />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
        <rect key={i} x={i * 30 + 2} y="248" width="26" height="26" rx="5" fill="#e9f8f7" />
      ))}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
        <rect key={i} x={i * 30 - 13} y="278" width="26" height="26" rx="5" fill="#e9f8f7" />
      ))}

      {/* window onto Pohorje */}
      <g>
        <rect x="16" y="26" width="124" height="118" rx="16" fill={WOOD_S} />
        <rect x="16" y="26" width="124" height="112" rx="16" fill={WOOD} />
        <rect x="26" y="36" width="104" height="94" rx="10" fill="#d9f3f1" />
        <clipPath id="pek-win">
          <rect x="26" y="36" width="104" height="94" rx="10" />
        </clipPath>
        <g clipPath="url(#pek-win)">
          <path d="M38 58 a9 9 0 0 1 9-9 a12 12 0 0 1 21-1 a8 8 0 0 1 14 6 a5 5 0 0 1 0 4Z" fill="#fff" />
          <path d="M20 112 C46 84 70 78 96 88 C112 94 124 90 140 82 V140 H20Z" fill="#3cc062" />
          <path d="M96 88 C112 94 124 90 140 82 V140 H104 C108 118 104 100 96 88Z" fill="#24934a" />
          <path d="M20 122 C50 112 80 116 140 108 V140 H20Z" fill="#24934a" />
          {/* Maribor roofs */}
          <rect x="34" y="114" width="20" height="18" rx="2" fill="#fff1db" />
          <path d="M31 115 L44 103 L57 115Z" fill="#ff7a59" />
          <path d="M44 103 L57 115 H44Z" fill="#d9563a" />
          <rect x="64" y="118" width="16" height="14" rx="2" fill="#fff1db" />
          <path d="M62 119 L72 110 L82 119Z" fill="#ffbd2e" />
          <path d="M72 110 L82 119 H72Z" fill="#e0930a" />
          <rect x="92" y="108" width="12" height="24" rx="2" fill="#f0e3cf" />
          <path d="M90 109 L98 96 L106 109Z" fill="#12b3ae" />
          <path d="M98 96 L106 109 H98Z" fill="#0a8783" />
        </g>
        {/* mullions + sill */}
        <rect x="75" y="36" width="6" height="94" fill={WOOD} />
        <rect x="26" y="80" width="104" height="6" fill={WOOD} />
        <rect x="10" y="134" width="136" height="12" rx="6" fill={WOOD_L} />
        <rect x="10" y="141" width="136" height="5" rx="2.5" fill={WOOD_S} />
      </g>

      {/* clock: just after eight in the morning */}
      <g transform="translate(176 58)">
        <circle r="25" fill="#0a8783" />
        <circle r="25" cy="-2" fill="#12b3ae" />
        <circle r="19" cy="-2" fill="#fff" />
        {[0, 90, 180, 270].map((a) => (
          <rect key={a} x="-1.5" y="-19" width="3" height="5" rx="1.5" fill="#cfd6d8" transform={`translate(0 -2) rotate(${a})`} />
        ))}
        <rect x="-2" y="-14" width="4" height="13" rx="2" fill="#3b4649" transform="translate(0 -2) rotate(-118)" />
        <rect x="-1.6" y="-16" width="3.2" height="16" rx="1.6" fill="#3b4649" transform="translate(0 -2) rotate(12)" />
        <circle r="3" cy="-2" fill="#ff5c5c" />
      </g>

      {/* price board (cenik), chalk on slate */}
      <g>
        <rect x="212" y="20" width="148" height="140" rx="14" fill={WOOD_S} />
        <rect x="212" y="20" width="148" height="134" rx="14" fill={WOOD} />
        <rect x="221" y="29" width="130" height="116" rx="8" fill="#3b4649" />
        <rect x="221" y="29" width="130" height="10" rx="5" fill="#5b6a6e" opacity="0.45" />
        <text x="286" y="54" textAnchor="middle" fill="#ffbd2e" fontFamily="var(--font-display)" fontWeight="600" fontSize="16" letterSpacing="1.5">
          {(board?.title ?? 'Cenik').toUpperCase()}
        </text>
        {(board?.rows ?? []).slice(0, 5).map((r, i) => (
          <g key={r.sl} fontFamily="var(--font)" fontWeight="800" fontSize="11.5" fill="#f4ead6">
            <text x="232" y={74 + i * 16}>{r.sl}</text>
            <text x="340" y={74 + i * 16} textAnchor="end" fill="#fff">
              {r.price}
            </text>
          </g>
        ))}
      </g>

      {/* shelves with bread */}
      <rect x="0" y="186" width="375" height="9" rx="3" fill={WOOD} />
      <rect x="0" y="193" width="375" height="5" fill={WOOD_S} />
      <Loaf x={14} y={186} w={36} />
      <Loaf x={54} y={186} w={30} />
      <Loaf x={90} y={186} w={34} />
      <Loaf x={236} y={186} w={34} />
      <Loaf x={276} y={186} w={30} />
      <Loaf x={312} y={186} w={40} />
      {/* baskets on the lower shelf */}
      <rect x="0" y="236" width="375" height="8" rx="3" fill={WOOD} />
      <rect x="0" y="242" width="375" height="4" fill={WOOD_S} />
      <g>
        <Rogljic x={98} y={222} s={0.8} />
        <Rogljic x={118} y={224} s={0.8} flip />
        <path d="M84 222 h50 l-5 14 h-40Z" fill={WOOD_D} />
        <path d="M84 222 h50 l-1 4 h-48Z" fill={WOOD_S} />
      </g>
      <g>
        <rect x="246" y="214" width="12" height="22" rx="6" fill={CRUST} transform="rotate(-12 252 225)" />
        <rect x="258" y="212" width="12" height="24" rx="6" fill={CRUST_S} transform="rotate(6 264 224)" />
        <rect x="270" y="214" width="12" height="22" rx="6" fill={CRUST} transform="rotate(14 276 225)" />
        <path d="M240 222 h50 l-5 14 h-40Z" fill={WOOD_D} />
        <path d="M240 222 h50 l-1 4 h-48Z" fill={WOOD_S} />
      </g>
    </svg>
  );
}

export function PekarnaFront({ till }: { till?: string }) {
  return (
    <svg viewBox="0 0 375 500" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {/* floor tiles */}
      <rect x="0" y="436" width="375" height="64" fill="#f3d9b5" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <path key={i} d={`M${i * 54 - 20} 500 L${i * 54 + 8} 436 H${i * 54 + 34} L${i * 54 + 8} 500Z`} fill="#ebc99b" />
      ))}

      {/* coffee machine on the counter's left end */}
      <g>
        <rect x="14" y="214" width="56" height="80" rx="10" fill="#d93b3f" />
        <rect x="14" y="214" width="50" height="80" rx="10" fill="#ff5c5c" />
        <rect x="14" y="214" width="56" height="16" rx="8" fill="#3b4649" />
        <rect x="22" y="238" width="38" height="16" rx="5" fill="#ffe2e0" />
        <circle cx="30" cy="246" r="3.4" fill="#3cc062" />
        <rect x="38" y="243.5" width="16" height="5" rx="2.5" fill="#ff5c5c" opacity="0.6" />
        <rect x="32" y="258" width="18" height="6" rx="3" fill="#3b4649" />
        {/* little cup */}
        <rect x="31" y="272" width="20" height="16" rx="5" fill="#fff" />
        <rect x="31" y="272" width="20" height="5" rx="2.5" fill="#e3e7e8" />
        <path d="M51 276 a5 5 0 0 1 0 9" stroke="#fff" strokeWidth="3" fill="none" />
      </g>

      {/* till on the right */}
      <g>
        <path d="M268 262 h70 l8 30 h-86Z" fill="#262f31" />
        <path d="M268 262 h70 l8 30 h-86Z" fill="#3b4649" transform="translate(0 -3)" />
        <rect x="282" y="226" width="44" height="32" rx="7" fill="#3b4649" />
        <rect x="287" y="231" width="34" height="18" rx="4" fill="#06615e" />
        <text x="304" y="244.5" textAnchor="middle" fill="#c6f1ee" fontFamily="var(--font)" fontWeight="800" fontSize="10.5">
          {till ?? '0,00 €'}
        </text>
        <rect x="300" y="257" width="8" height="8" fill="#262f31" />
        {[0, 1, 2].map((i) => (
          <rect key={i} x={276 + i * 20} y={270} width="14" height="6" rx="3" fill="#5b6a6e" />
        ))}
      </g>

      {/* counter top */}
      <rect x="-4" y="288" width="383" height="16" rx="7" fill={WOOD_L} />
      <rect x="-4" y="298" width="383" height="8" fill={WOOD_S} />
      {/* counter front: planks */}
      <rect x="0" y="306" width="375" height="132" fill={WOOD} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={250 + i * 22} y="306" width="3" height="132" fill={WOOD_S} opacity="0.55" />
      ))}
      <rect x="0" y="430" width="375" height="10" fill={WOOD_S} />

      {/* the vitrina: glass display set into the counter */}
      <g>
        <rect x="16" y="314" width="222" height="112" rx="14" fill={WOOD_D} />
        <rect x="22" y="320" width="210" height="100" rx="10" fill="#e9f8f7" />
        {/* top tray: bureki and rogljiči */}
        <rect x="30" y="364" width="194" height="6" rx="3" fill="#cfd6d8" />
        <Burek x={58} y={354} />
        <Burek x={102} y={354} />
        <Rogljic x={150} y={356} s={0.95} />
        <Rogljic x={190} y={356} s={0.95} flip />
        {/* bottom tray: bread */}
        <rect x="30" y="408" width="194" height="6" rx="3" fill="#cfd6d8" />
        <Loaf x={40} y={408} w={44} />
        <Loaf x={96} y={408} w={38} />
        <Loaf x={146} y={408} w={44} />
        <Loaf x={196} y={408} w={24} />
        {/* glass shine */}
        <path d="M44 320 h22 l-30 100 h-14Z" fill="#fff" opacity="0.55" />
        <path d="M76 320 h8 l-30 100 h-8Z" fill="#fff" opacity="0.45" />
        <rect x="22" y="320" width="210" height="5" rx="2.5" fill="#fff" opacity="0.7" />
      </g>
    </svg>
  );
}
