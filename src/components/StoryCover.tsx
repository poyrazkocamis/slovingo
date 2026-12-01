/**
 * Story covers: one flat object per story on a rounded square (the story library in Practice).
 * Same construction rules as the rest of the app's art: flat shapes, rounded geometry, no outlines,
 * 2–3 tones per colour (base / shadow / highlight), one soft ground shadow, corner radius 22 on a 100 grid.
 * Each object hints at its story's plot (a burek at Gregor's, the number six bus ticket, the dorm key…).
 */
import type { ReactNode } from 'react';

// palette: [base, shadow, highlight]
const GOLD = ['#ffbd2e', '#e0930a', '#ffe08a'];
const POPPY = ['#ff5c5c', '#d93b3f', '#ff9a94'];
const SEA = ['#3a8ef0', '#2568c4', '#8fc0ff'];
const SOCA = ['#12b3ae', '#0a8783', '#7fe0db'];
const ALPINE = ['#3cc062', '#24934a', '#9be6ad'];
const EMBER = ['#ff8a1f', '#d9650a', '#ffc58f'];
const WOOD = ['#c8823a', '#9a5d22', '#e8b072'];
const PASTRY = ['#f2b24a', '#c97f1c', '#ffd98a'];
const INK = ['#3b4649', '#283134', '#5d6c70'];
const SNOW = ['#ffffff', '#cfd6d8', '#ffffff'];
const GROUND = 'rgba(23,52,61,0.13)';

interface Cover {
  bg: string;
  disc: string;
  art: ReactNode;
}

/** An Archimedean spiral path (for the burek). */
function spiral(cx: number, cy: number, r: number, turns: number) {
  const pts: string[] = [];
  const steps = Math.round(turns * 28);
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * turns * Math.PI * 2;
    const rr = (i / steps) * r;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr * 0.62).toFixed(1)}`);
  }
  return 'M' + pts.join(' L');
}

const Ground = ({ y = 83, rx = 27 }: { y?: number; rx?: number }) => <ellipse cx="50" cy={y} rx={rx} ry="4.5" fill={GROUND} />;

const COVERS: Record<string, Cover> = {
  // A new friend: a student ID card on a lanyard
  'story-nika': {
    bg: '#dbeafe',
    disc: '#eef5ff',
    art: (
      <>
        <Ground y={84} rx={25} />
        <path d="M33 6 L46 38" stroke={SOCA[1]} strokeWidth="6" strokeLinecap="round" />
        <path d="M67 6 L54 38" stroke={SOCA[0]} strokeWidth="6" strokeLinecap="round" />
        <rect x="21" y="42" width="58" height="40" rx="8" fill={SNOW[1]} />
        <rect x="21" y="38" width="58" height="40" rx="8" fill={SNOW[0]} />
        <path d="M21 46 a8 8 0 0 1 8 -8 h42 a8 8 0 0 1 8 8 v4 h-58 z" fill={SOCA[0]} />
        <rect x="43" y="34" width="14" height="9" rx="3" fill={GOLD[1]} />
        <rect x="43" y="34" width="14" height="5" rx="2.5" fill={GOLD[0]} />
        <rect x="27" y="55" width="17" height="18" rx="4" fill={SOCA[2]} />
        <circle cx="35.5" cy="62" r="4" fill={SOCA[1]} />
        <path d="M28.5 73 a7 6 0 0 1 14 0 z" fill={SOCA[1]} />
        <rect x="49" y="57" width="23" height="4.5" rx="2.25" fill={SNOW[1]} />
        <rect x="49" y="65" width="16" height="4.5" rx="2.25" fill={SNOW[1]} />
      </>
    ),
  },
  // The neighbour: Babica Marta's ball of yarn and knitting needles
  'story-marta': {
    bg: '#fff0c4',
    disc: '#fff8e0',
    art: (
      <>
        <Ground y={82} rx={28} />
        <path d="M20 30 L70 76" stroke={WOOD[1]} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M80 30 L30 76" stroke={WOOD[0]} strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="20" cy="30" r="4.5" fill={GOLD[0]} />
        <circle cx="80" cy="30" r="4.5" fill={GOLD[0]} />
        <circle cx="50" cy="56" r="24" fill={POPPY[0]} />
        <path d="M71 44 a24 24 0 0 1 -38 29 a26 26 0 0 0 38 -29 z" fill={POPPY[1]} />
        <g fill="none" stroke={POPPY[1]} strokeWidth="3" strokeLinecap="round">
          <path d="M30 46 q14 -8 30 6 q8 7 12 14" />
          <path d="M28 56 q16 -10 34 4 q5 4 7 10" />
          <path d="M32 68 q12 -6 22 2" />
          <path d="M44 33 q-6 14 4 30" />
        </g>
        <ellipse cx="40" cy="42" rx="6" ry="3.5" fill={POPPY[2]} transform="rotate(-30 40 42)" />
        <path d="M70 72 q8 10 14 8" fill="none" stroke={POPPY[0]} strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  // Coffee or tea?: a cup of tea with the bag's tag hanging out
  'story-tea': {
    bg: '#d4f5dc',
    disc: '#ebfbef',
    art: (
      <>
        <ellipse cx="50" cy="77" rx="32" ry="8" fill={SNOW[1]} />
        <ellipse cx="50" cy="75" rx="32" ry="7.5" fill={SNOW[0]} />
        <path d="M68 48 a10 10 0 1 1 0 18" fill="none" stroke={SEA[1]} strokeWidth="6" strokeLinecap="round" />
        <path d="M26 44 h48 v6 a24 24 0 0 1 -48 0 z" fill={SEA[0]} />
        <path d="M66 44 h8 v6 a24 24 0 0 1 -24 24 a22 22 0 0 0 16 -24 z" fill={SEA[1]} />
        <ellipse cx="50" cy="44" rx="24" ry="5.5" fill={SEA[2]} />
        <ellipse cx="50" cy="44.5" rx="20" ry="4" fill="#c8752a" />
        <path d="M34 44 q-6 5 -9 13" fill="none" stroke={WOOD[2]} strokeWidth="2" strokeLinecap="round" />
        <rect x="20" y="57" width="10" height="11" rx="2.5" fill={GOLD[0]} />
        <rect x="20" y="64" width="10" height="4" rx="2" fill={GOLD[1]} />
        <path d="M44 36 q-5 -6 0 -12 q5 -6 0 -12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <path d="M56 36 q-5 -6 0 -12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  // Breakfast at Gregor's: a spiral burek on bakery paper
  'story-gregor': {
    bg: '#ffe2e0',
    disc: '#fff1ef',
    art: (
      <>
        <ellipse cx="50" cy="66" rx="38" ry="17" fill={SNOW[1]} />
        <ellipse cx="50" cy="63" rx="38" ry="17" fill={SNOW[0]} />
        <ellipse cx="50" cy="63" rx="29" ry="12" fill="#f1f4f5" />
        <ellipse cx="50" cy="62" rx="30" ry="15" fill={PASTRY[1]} />
        <ellipse cx="50" cy="58" rx="30" ry="15" fill={PASTRY[0]} />
        <path d={spiral(50, 58, 27, 2.6)} fill="none" stroke={PASTRY[1]} strokeWidth="3.4" strokeLinecap="round" />
        <path d="M30 51 q8 -6 18 -6" fill="none" stroke={PASTRY[2]} strokeWidth="3" strokeLinecap="round" />
        <circle cx="62" cy="52" r="1.3" fill={PASTRY[2]} />
        <circle cx="40" cy="64" r="1.3" fill={PASTRY[2]} />
        <circle cx="66" cy="63" r="1.3" fill={PASTRY[2]} />
      </>
    ),
  },
  // The number six bus: a bus ticket
  'story-luka': {
    bg: '#fff0c4',
    disc: '#fff8e0',
    art: (
      <>
        <Ground y={80} rx={30} />
        <g transform="rotate(-10 50 52)">
          <mask id="cover-ticket">
            <rect x="14" y="30" width="72" height="44" rx="7" fill="#fff" />
            <circle cx="14" cy="52" r="6" fill="#000" />
            <circle cx="86" cy="52" r="6" fill="#000" />
          </mask>
          <g mask="url(#cover-ticket)">
            <rect x="14" y="33" width="72" height="44" rx="7" fill={SOCA[1]} />
            <rect x="14" y="30" width="72" height="44" rx="7" fill={SOCA[0]} />
            <rect x="14" y="30" width="72" height="10" fill={SOCA[2]} />
          </g>
          <path d="M62 44 v26" stroke={SOCA[1]} strokeWidth="2.5" strokeDasharray="1 4.5" strokeLinecap="round" />
          <circle cx="40" cy="57" r="13" fill="#fff" />
          <text x="40" y="64.5" textAnchor="middle" fontFamily="Fredoka, Nunito, sans-serif" fontWeight="700" fontSize="21" fill={SOCA[1]}>
            6
          </text>
          <rect x="67" y="49" width="13" height="4" rx="2" fill={SOCA[2]} />
          <rect x="67" y="57" width="9" height="4" rx="2" fill={SOCA[2]} />
        </g>
      </>
    ),
  },
  // First night in the dorm: the room key on its ring
  'story-dorm': {
    bg: '#ffe6cc',
    disc: '#fff2e4',
    art: (
      <>
        <Ground y={82} rx={26} />
        <circle cx="28" cy="30" r="10" fill="none" stroke={INK[2]} strokeWidth="4" />
        <rect x="16" y="38" width="16" height="20" rx="5" fill={SOCA[0]} transform="rotate(-14 24 48)" />
        <rect x="16" y="52" width="16" height="6" rx="3" fill={SOCA[1]} transform="rotate(-14 24 48)" />
        <circle cx="24" cy="42" r="2.2" fill="#fff2e4" transform="rotate(-14 24 48)" />
        <g transform="rotate(32 52 52)">
          <rect x="44" y="47" width="40" height="11" rx="5.5" fill={GOLD[1]} />
          <rect x="44" y="47" width="40" height="7" rx="3.5" fill={GOLD[0]} />
          <rect x="64" y="55" width="7" height="11" rx="2.5" fill={GOLD[1]} />
          <rect x="74" y="55" width="7" height="15" rx="2.5" fill={GOLD[1]} />
          <circle cx="36" cy="52" r="15" fill={GOLD[1]} />
          <circle cx="36" cy="50" r="15" fill={GOLD[0]} />
          <circle cx="31" cy="50" r="5" fill="#fff2e4" />
          <path d="M28 40 a12 12 0 0 1 14 -2" fill="none" stroke={GOLD[2]} strokeWidth="3" strokeLinecap="round" />
        </g>
      </>
    ),
  },
  // Apples from Marta: a basket of apples from the market
  'story-market': {
    bg: '#d4f5dc',
    disc: '#ebfbef',
    art: (
      <>
        <Ground y={85} rx={28} />
        <path d="M26 54 a24 30 0 0 1 48 0" fill="none" stroke={WOOD[1]} strokeWidth="5" strokeLinecap="round" />
        <circle cx="35" cy="50" r="11" fill={POPPY[0]} />
        <path d="M44 56 a11 11 0 0 1 -19 0 a12 10 0 0 0 19 0 z" fill={POPPY[1]} />
        <circle cx="65" cy="50" r="11" fill={ALPINE[0]} />
        <path d="M74 56 a11 11 0 0 1 -19 0 a12 10 0 0 0 19 0 z" fill={ALPINE[1]} />
        <circle cx="50" cy="45" r="12" fill={POPPY[0]} />
        <ellipse cx="45" cy="41" rx="3" ry="2" fill={POPPY[2]} transform="rotate(-30 45 41)" />
        <path d="M50 34 q1 -4 3 -6" stroke={WOOD[1]} strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <path d="M53 31 q6 -4 9 0 q-5 4 -9 0 z" fill={ALPINE[0]} />
        <path d="M24 58 h52 l-6 22 a6 6 0 0 1 -6 4.5 h-28 a6 6 0 0 1 -6 -4.5 z" fill={WOOD[0]} />
        <path d="M60 58 h16 l-6 22 a6 6 0 0 1 -6 4.5 h-6 z" fill={WOOD[1]} />
        <g stroke={WOOD[1]} strokeWidth="2.5" strokeLinecap="round">
          <path d="M28 67 h44" />
          <path d="M30 75 h40" />
        </g>
        <rect x="20" y="54" width="60" height="8" rx="4" fill={WOOD[2]} />
      </>
    ),
  },
  // Lost at the faculty: a stack of library books
  'story-faculty': {
    bg: '#dbeafe',
    disc: '#eef5ff',
    art: (
      <>
        <Ground y={84} rx={30} />
        <rect x="20" y="66" width="62" height="15" rx="4" fill={SEA[1]} />
        <rect x="20" y="66" width="62" height="11" rx="4" fill={SEA[0]} />
        <rect x="26" y="69" width="50" height="5" rx="2.5" fill={SEA[2]} />
        <rect x="16" y="52" width="58" height="15" rx="4" fill={ALPINE[1]} />
        <rect x="16" y="52" width="58" height="11" rx="4" fill={ALPINE[0]} />
        <rect x="68" y="54" width="4" height="9" rx="2" fill={SNOW[1]} />
        <rect x="22" y="55" width="30" height="5" rx="2.5" fill={ALPINE[2]} />
        <g transform="rotate(-6 50 44)">
          <rect x="22" y="37" width="58" height="15" rx="4" fill={POPPY[1]} />
          <rect x="22" y="37" width="58" height="11" rx="4" fill={POPPY[0]} />
          <rect x="26" y="39" width="5" height="9" rx="2" fill={SNOW[0]} />
          <rect x="36" y="40" width="34" height="5" rx="2.5" fill={POPPY[2]} />
          <path d="M66 49 v12 l4 -3 l4 3 v-12 z" fill={GOLD[0]} />
        </g>
      </>
    ),
  },
  // Plans for Pohorje: a hiking backpack with a pine patch
  'story-weekend': {
    bg: '#c6f1ee',
    disc: '#e4faf8',
    art: (
      <>
        <Ground y={85} rx={26} />
        <path d="M42 22 a8 8 0 0 1 16 0" fill="none" stroke={EMBER[1]} strokeWidth="4.5" strokeLinecap="round" />
        <rect x="26" y="24" width="48" height="58" rx="16" fill={EMBER[1]} />
        <rect x="26" y="24" width="44" height="58" rx="16" fill={EMBER[0]} />
        <path d="M26 42 a16 16 0 0 1 16 -18 h16 a16 16 0 0 1 16 18 q-24 10 -48 0 z" fill={EMBER[1]} />
        <rect x="47" y="40" width="6" height="10" rx="3" fill={INK[0]} />
        <rect x="34" y="56" width="32" height="20" rx="8" fill={EMBER[1]} />
        <rect x="34" y="56" width="32" height="5" rx="2.5" fill={EMBER[2]} />
        <path d="M50 62 l6 9 h-12 z" fill={ALPINE[0]} />
        <rect x="48.8" y="70" width="2.4" height="3.5" rx="1" fill={WOOD[1]} />
        <path d="M34 30 q-4 2 -4 8" fill="none" stroke={EMBER[2]} strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  // The international kitchen: a steaming pot for the shared dinner
  'story-kitchen': {
    bg: '#ffe6cc',
    disc: '#fff2e4',
    art: (
      <>
        <Ground y={83} rx={30} />
        <rect x="12" y="50" width="14" height="7" rx="3.5" fill={INK[0]} />
        <rect x="74" y="50" width="14" height="7" rx="3.5" fill={INK[0]} />
        <path d="M22 46 h56 v22 a12 12 0 0 1 -12 12 h-32 a12 12 0 0 1 -12 -12 z" fill={SEA[0]} />
        <path d="M66 46 h12 v22 a12 12 0 0 1 -12 12 h-6 a12 12 0 0 0 6 -12 z" fill={SEA[1]} />
        <rect x="22" y="58" width="56" height="5" fill={SNOW[0]} />
        <rect x="66" y="58" width="12" height="5" fill={SNOW[1]} />
        <ellipse cx="50" cy="45" rx="30" ry="6" fill={SEA[1]} />
        <ellipse cx="50" cy="43" rx="30" ry="6" fill={SEA[2]} />
        <rect x="45" y="34" width="10" height="7" rx="3.5" fill={INK[0]} />
        <path d="M36 30 q-5 -6 0 -12 q5 -6 0 -12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        <path d="M64 30 q-5 -6 0 -12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  // Two drinks on Lent: the café bill (račun) with a coin on top
  'story-lent-cafe': {
    bg: '#dbeafe',
    disc: '#eef5ff',
    art: (
      <>
        <Ground y={86} rx={26} />
        <g transform="rotate(-8 50 50)">
          <path d="M30 14 h40 a4 4 0 0 1 4 4 v62 l-5 4 l-5 -4 l-5 4 l-5 -4 l-5 4 l-5 -4 l-5 4 l-5 -4 l-5 4 l-4 -4 v-62 a4 4 0 0 1 4 -4 z" fill={SNOW[1]} transform="translate(0 2)" />
          <path d="M30 14 h40 a4 4 0 0 1 4 4 v62 l-5 4 l-5 -4 l-5 4 l-5 -4 l-5 4 l-5 -4 l-5 4 l-5 -4 l-5 4 l-4 -4 v-62 a4 4 0 0 1 4 -4 z" fill={SNOW[0]} />
          <rect x="38" y="21" width="24" height="5" rx="2.5" fill={SEA[0]} />
          {[33, 41, 49].map((y) => (
            <g key={y}>
              <rect x="32" y={y} width="20" height="4" rx="2" fill={SNOW[1]} />
              <rect x="58" y={y} width="10" height="4" rx="2" fill={SNOW[1]} />
            </g>
          ))}
          <rect x="32" y="58" width="36" height="2.5" rx="1.25" fill={SNOW[1]} />
          <rect x="32" y="65" width="16" height="5" rx="2.5" fill={INK[2]} />
          <rect x="56" y="65" width="12" height="5" rx="2.5" fill={INK[2]} />
        </g>
        <ellipse cx="70" cy="77" rx="14" ry="5" fill={GROUND} />
        <circle cx="70" cy="70" r="12" fill={GOLD[1]} />
        <circle cx="70" cy="68" r="12" fill={GOLD[0]} />
        <circle cx="70" cy="68" r="7.5" fill="none" stroke={GOLD[2]} strokeWidth="2.5" />
        <path d="M63 61 a10 10 0 0 1 6 -3" stroke="#fff6d6" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  // The last bus: the bus-stop clock at ten, under the night sky
  'story-last-bus': {
    bg: '#2c4a7a',
    disc: '#365a91',
    art: (
      <>
        <circle cx="20" cy="22" r="1.8" fill={GOLD[2]} />
        <circle cx="82" cy="18" r="1.4" fill={GOLD[2]} />
        <circle cx="78" cy="66" r="1.2" fill={GOLD[2]} />
        <path d="M76 30 a9 9 0 1 0 8 12 a7 7 0 0 1 -8 -12 z" fill={GOLD[0]} />
        <ellipse cx="50" cy="86" rx="16" ry="3.5" fill="rgba(0,0,0,0.18)" />
        <rect x="46" y="58" width="8" height="28" rx="4" fill={INK[1]} />
        <rect x="46" y="58" width="4" height="28" rx="2" fill={INK[2]} />
        <circle cx="50" cy="42" r="25" fill={INK[1]} />
        <circle cx="50" cy="40" r="25" fill={INK[0]} />
        <circle cx="50" cy="40" r="19.5" fill="#fff" />
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x="49" y="23" width="2" height={i % 3 === 0 ? 5 : 3} rx="1" fill={INK[2]} transform={`rotate(${i * 30} 50 40)`} />
        ))}
        <path d="M50 40 L50 26.5" stroke={INK[0]} strokeWidth="3.4" strokeLinecap="round" />
        <path d="M50 40 L40.5 34.5" stroke={INK[0]} strokeWidth="4" strokeLinecap="round" />
        <circle cx="50" cy="40" r="3" fill={POPPY[0]} />
      </>
    ),
  },
  // A jacket for winter: the black puffer jacket
  'story-jacket': {
    bg: '#c6f1ee',
    disc: '#e4faf8',
    art: (
      <>
        <Ground y={86} rx={28} />
        <path d="M30 30 q-12 4 -14 18 l-2 28 a5 5 0 0 0 10 1 l4 -24 z" fill={INK[1]} />
        <path d="M70 30 q12 4 14 18 l2 28 a5 5 0 0 1 -10 1 l-4 -24 z" fill={INK[1]} />
        <rect x="27" y="26" width="46" height="57" rx="12" fill={INK[0]} />
        <g stroke={INK[1]} strokeWidth="2.6" strokeLinecap="round">
          <path d="M28 42 q22 4 44 0" fill="none" />
          <path d="M28 56 q22 4 44 0" fill="none" />
          <path d="M28 70 q22 4 44 0" fill="none" />
        </g>
        <path d="M33 33 q8 -2 10 0" stroke={INK[2]} strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M33 47 q6 -1 9 0" stroke={INK[2]} strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M36 20 h28 a4 4 0 0 1 4 4 v6 q-18 8 -36 0 v-6 a4 4 0 0 1 4 -4 z" fill={INK[2]} />
        <rect x="49" y="28" width="2.6" height="54" rx="1.3" fill={GOLD[0]} />
        <rect x="47" y="36" width="6.6" height="8" rx="2" fill={GOLD[1]} />
      </>
    ),
  },
  // Babica Marta knows best: the thermometer (Alex has a fever)
  'story-cold': {
    bg: '#ffe2e0',
    disc: '#fff1ef',
    art: (
      <>
        <Ground y={82} rx={24} />
        <g transform="rotate(38 50 50)">
          <rect x="41" y="10" width="18" height="62" rx="9" fill={SNOW[1]} />
          <rect x="41" y="10" width="15" height="62" rx="7.5" fill={SNOW[0]} />
          <circle cx="50" cy="76" r="13" fill={POPPY[1]} />
          <circle cx="49" cy="75" r="12" fill={POPPY[0]} />
          <rect x="46.5" y="24" width="7" height="48" rx="3.5" fill={POPPY[0]} />
          <circle cx="45" cy="72" r="3" fill={POPPY[2]} />
          {[28, 36, 44, 52, 60].map((y) => (
            <rect key={y} x="55" y={y} width="4" height="2" rx="1" fill={SNOW[1]} />
          ))}
        </g>
      </>
    ),
  },
  // Rain on Saturday: an open umbrella in the rain
  'story-rain': {
    bg: '#dbeafe',
    disc: '#eef5ff',
    art: (
      <>
        <Ground y={86} rx={22} />
        <path d="M50 46 v28 a7 7 0 0 1 -14 0" fill="none" stroke={WOOD[1]} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M18 48 a32 30 0 0 1 64 0 z" fill={EMBER[0]} />
        <path d="M50 18 a16 30 0 0 1 16 30 h-32 a16 30 0 0 1 16 -30 z" fill={GOLD[0]} />
        <path d="M50 18 a32 30 0 0 1 32 30 h-16 a16 30 0 0 0 -16 -30 z" fill={EMBER[1]} />
        <path d="M18 48 q8 -6 16 0 q8 -6 16 0 q8 -6 16 0 q8 -6 16 0 z" fill="#eef5ff" />
        <circle cx="50" cy="17" r="2.6" fill={WOOD[1]} />
        {[
          [14, 64],
          [24, 76],
          [70, 62],
          [80, 74],
          [84, 22],
          [16, 24],
        ].map(([x, y]) => (
          <path key={`${x}-${y}`} d={`M${x} ${y} q-3.5 5 0 7 q3.5 -2 0 -7 z`} fill={SEA[0]} />
        ))}
      </>
    ),
  },
  // Marta's photos: a framed family photo (a day out under the mountains)
  'story-photos': {
    bg: '#fff0c4',
    disc: '#fff8e0',
    art: (
      <>
        <Ground y={84} rx={28} />
        <rect x="22" y="22" width="56" height="58" rx="6" fill={WOOD[1]} />
        <rect x="22" y="20" width="56" height="58" rx="6" fill={WOOD[0]} />
        <rect x="29" y="27" width="42" height="44" rx="3" fill="#bde5ff" />
        <circle cx="61" cy="37" r="5" fill={GOLD[0]} />
        <path d="M29 62 l12 -16 l9 10 l7 -7 l14 15 v7 h-42 z" fill={ALPINE[1]} />
        <path d="M41 46 l4 5 l-2 2 l-3 -2 l-3 2 z" fill="#fff" />
        <path d="M29 64 q21 -6 42 0 v7 h-42 z" fill={ALPINE[0]} />
        <circle cx="44" cy="61" r="3" fill={POPPY[0]} />
        <rect x="41.5" y="63" width="5" height="6" rx="2" fill={POPPY[0]} />
        <circle cx="54" cy="61" r="3" fill={SOCA[0]} />
        <rect x="51.5" y="63" width="5" height="6" rx="2" fill={SOCA[0]} />
        <path d="M24 24 h20" stroke={WOOD[2]} strokeWidth="2.5" strokeLinecap="round" />
      </>
    ),
  },
  // A day in Alex's life: the exam paper (the very good excuse) and a pencil
  'story-day': {
    bg: '#d4f5dc',
    disc: '#ebfbef',
    art: (
      <>
        <Ground y={85} rx={28} />
        <g transform="rotate(-6 50 50)">
          <path d="M26 18 h36 l12 12 v50 a4 4 0 0 1 -4 4 h-44 a4 4 0 0 1 -4 -4 v-58 a4 4 0 0 1 4 -4 z" fill={SNOW[1]} />
          <path d="M26 16 h36 l12 12 v50 a4 4 0 0 1 -4 4 h-44 a4 4 0 0 1 -4 -4 v-58 a4 4 0 0 1 4 -4 z" fill={SNOW[0]} />
          <path d="M62 16 v8 a4 4 0 0 0 4 4 h8 z" fill={SNOW[1]} />
          <rect x="29" y="24" width="22" height="5" rx="2.5" fill={SEA[0]} />
          {[40, 52, 64].map((y) => (
            <g key={y}>
              <path d={`M30 ${y + 1} l3 3 l5 -6`} fill="none" stroke={ALPINE[0]} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="42" y={y - 1} width="22" height="4" rx="2" fill={SNOW[1]} />
            </g>
          ))}
        </g>
        <g transform="rotate(40 64 60)">
          <rect x="56" y="34" width="12" height="9" rx="3" fill={POPPY[2]} />
          <rect x="56" y="42" width="12" height="4" fill={INK[2]} />
          <rect x="56" y="46" width="12" height="30" fill={GOLD[0]} />
          <rect x="62" y="46" width="6" height="30" fill={GOLD[1]} />
          <path d="M56 76 h12 l-6 11 z" fill={PASTRY[2]} />
          <path d="M60 83.3 h4 l-2 3.7 z" fill={INK[0]} />
        </g>
      </>
    ),
  },
  // So, how was Saturday?: a photo of Pohorje from Alex's trip, sun over the green hills
  'story-saturday': {
    bg: '#dbe9ff',
    disc: '#eef4ff',
    art: (
      <>
        <Ground y={85} rx={27} />
        <g transform="rotate(-7 50 52)">
          <rect x="21" y="19" width="58" height="64" rx="5" fill={SNOW[1]} />
          <rect x="21" y="17" width="58" height="64" rx="5" fill={SNOW[0]} />
          <rect x="27" y="23" width="46" height="42" rx="3" fill={SEA[2]} />
          <circle cx="62" cy="33" r="6" fill={GOLD[0]} />
          <circle cx="62" cy="33" r="3.5" fill={GOLD[2]} />
          <path d="M27 58 L41 38 L49 48 L57 41 L73 58 V65 H27 Z" fill={ALPINE[1]} />
          <path d="M41 38 L45.5 44.5 L42 46 L39 43.5 L36.5 45 Z" fill={SNOW[0]} />
          <path d="M27 60 Q40 50 50 58 T73 56 V65 H27 Z" fill={ALPINE[0]} />
          <path d="M27 64 Q43 58 73 63 V65 H27 Z" fill={ALPINE[2]} />
          <rect x="33" y="71" width="22" height="4" rx="2" fill={SNOW[1]} />
        </g>
        <g transform="rotate(14 70 74)">
          <rect x="60" y="66" width="22" height="13" rx="3" fill={POPPY[1]} />
          <rect x="60" y="64" width="22" height="13" rx="3" fill={POPPY[0]} />
          <rect x="64" y="68" width="10" height="2.5" rx="1.25" fill={POPPY[2]} />
          <rect x="64" y="72" width="14" height="2.5" rx="1.25" fill={POPPY[2]} />
        </g>
      </>
    ),
  },
};

export const COVER_IDS = Object.keys(COVERS);
export const hasCover = (storyId: string) => storyId in COVERS;

/** The square cover for a story (falls back to a plain tile if a new story has no art yet). */
export function StoryCover({ storyId, size = 74 }: { storyId: string; size?: number }) {
  const c = COVERS[storyId];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Story cover" data-cover={storyId} style={{ display: 'block' }}>
      <rect width="100" height="100" rx="22" fill={c?.bg ?? '#e9f8f7'} />
      <circle cx="50" cy="50" r="38" fill={c?.disc ?? '#f4fcfb'} />
      {c?.art}
    </svg>
  );
}
