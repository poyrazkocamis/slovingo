/**
 * Monthly medallions: one Slovenian motif per month, earned by finishing MONTH_TARGET daily quests that month.
 * Construction (same for all 12): a scalloped gold rim (base, shadow 3 px lower, a highlight arc), a round face in
 * the month's colour, and a flat scene clipped to the face. Scenes use 2–3 tones per colour, rounded geometry and
 * no outlines, like the rest of Slovingo's art. Locked months render grey.
 */
import { useId, type CSSProperties, type ReactNode } from 'react';

import { MONTH_MEDALS } from './medalNames';
export { MONTH_MEDALS, type MonthMedal } from './medalNames';

const RIM = { base: '#ffbd2e', shade: '#e0930a', hi: '#ffe08a', inner: '#f2a20c' };

/** Wavy (scalloped) circle path: 16 soft lobes. */
function scallop(cx: number, cy: number, r: number, amp: number, lobes = 16): string {
  const pts: string[] = [];
  const n = lobes * 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r + amp * Math.cos(a * lobes);
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}
const RIM_PATH = scallop(60, 60, 53, 2.6);
const RIM_SHADE = scallop(60, 63, 53, 2.6);

/* shared bits */
const Pine = ({ x, y, s = 1, c = ['#3cc062', '#24934a'] }: { x: number; y: number; s?: number; c?: string[] }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-1.6" y="-2" width="3.2" height="6" rx="1" fill="#c7834a" />
    <path d="M0 -20 Q2 -16 7 -9 Q4 -9 3 -8.5 Q6 -5 10 0 Q0 1.5 -10 0 Q-6 -5 -3 -8.5 Q-4 -9 -7 -9 Q-2 -16 0 -20Z" fill={c[0]} />
    <path d="M0 -20 Q2 -16 7 -9 Q4 -9 3 -8.5 Q6 -5 10 0 Q5 0.8 0 0.9Z" fill={c[1]} />
  </g>
);
const Flake = ({ x, y, r = 1.6 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} fill="#fff" />;

/* ───────────── the 12 scenes (face centre 60,60, radius 43) ───────────── */

const SCENES: (() => ReactNode)[] = [
  // January: Pohorje, snowy hills above the city, pines and falling snow
  () => (
    <>
      <circle cx="82" cy="36" r="7" fill="#fff0c4" />
      <path d="M10 74 Q34 44 62 58 Q84 40 112 62 L112 112 L10 112Z" fill="#e9f3fb" />
      <path d="M62 58 Q84 40 112 62 L112 112 L70 112 Q78 82 62 58Z" fill="#cfe0ee" />
      <path d="M10 88 Q46 70 112 86 L112 112 L10 112Z" fill="#fff" />
      <path d="M60 79 Q88 76 112 86 L112 112 L74 112Z" fill="#e9f3fb" />
      <Pine x={38} y={74} s={1.15} />
      <Pine x={50} y={78} s={0.85} />
      <Pine x={84} y={80} s={1} />
      <path d="M33 58.5 Q38 55 43 58.5 Q38 57.5 33 58.5Z" fill="#fff" />
      <Flake x={30} y={40} />
      <Flake x={52} y={30} r={1.3} />
      <Flake x={66} y={44} />
      <Flake x={95} y={52} r={1.3} />
      <Flake x={22} y={60} r={1.2} />
    </>
  ),
  // February: Kurent, a shaggy white fleece figure with a dark mask, red-ringed eyes, long tongue, horns and ribbons
  () => (
    <>
      {/* horns: long, curving up and out */}
      <path d="M47 34 Q34 26 34 10 Q40 22 52 28Z" fill="#f7cf9c" />
      <path d="M73 34 Q86 26 86 10 Q80 22 68 28Z" fill="#f7cf9c" />
      <path d="M47 34 Q38 28 36 18 Q42 26 50 29Z" fill="#e9a868" />
      <path d="M73 34 Q82 28 84 18 Q78 26 70 29Z" fill="#e9a868" />
      {/* fleece: big lumpy white mound filling the bottom */}
      <path d="M12 112 Q10 90 22 84 Q18 70 32 66 Q32 52 46 52 Q52 44 60 48 Q68 44 74 52 Q88 52 88 66 Q102 70 98 84 Q110 90 108 112Z" fill="#ffffff" />
      <path d="M60 48 Q68 44 74 52 Q88 52 88 66 Q102 70 98 84 Q110 90 108 112 L72 112 Q80 80 60 48Z" fill="#e3e7e8" />
      <path d="M26 92 q4 -4 8 0 M38 104 q4 -4 8 0 M84 96 q4 -4 8 0 M24 76 q3 -3 6 0" stroke="#cfd6d8" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {/* ribbons hanging from the head over the fleece */}
      <path d="M44 40 Q40 60 44 80 L49 80 Q46 60 49 40Z" fill="#ff5c5c" />
      <path d="M38 42 Q32 58 34 72 L38.5 72 Q37 58 42 42Z" fill="#3a8ef0" />
      <path d="M76 40 Q80 60 76 80 L71 80 Q74 60 71 40Z" fill="#3cc062" />
      <path d="M82 42 Q88 58 86 72 L81.5 72 Q83 58 78 42Z" fill="#ffbd2e" />
      {/* mask */}
      <rect x="46" y="26" width="28" height="34" rx="12" fill="#3b4649" />
      <path d="M60 26 h2 a12 12 0 0 1 12 12 v10 a12 12 0 0 1 -12 12 h-2Z" fill="#262f31" />
      <circle cx="54" cy="38" r="5.2" fill="#ff5c5c" />
      <circle cx="66" cy="38" r="5.2" fill="#ff5c5c" />
      <circle cx="54" cy="38" r="3.4" fill="#fff" />
      <circle cx="66" cy="38" r="3.4" fill="#fff" />
      <circle cx="54.6" cy="38.6" r="1.7" fill="#262f31" />
      <circle cx="65.4" cy="38.6" r="1.7" fill="#262f31" />
      <rect x="57.6" y="41" width="4.8" height="7" rx="2.4" fill="#ff8a1f" />
      {/* white tusks and the long red tongue */}
      <path d="M51 51 L53 57 L55 51Z" fill="#fff" />
      <path d="M65 51 L67 57 L69 51Z" fill="#fff" />
      <path d="M56.5 51 Q60 49.5 63.5 51 Q63.5 62 61.4 70 Q60 73 58.6 70 Q56.5 62 56.5 51Z" fill="#ff5c5c" />
      <path d="M60 50.2 Q62 50.2 63.5 51 Q63.5 62 61.4 70 Q60.6 72 60 72Z" fill="#d93b3f" />
    </>
  ),
  // March: Planica, a ski jump under the Alps with a jumper in a V
  () => (
    <>
      <path d="M8 70 L30 40 L44 56 L64 30 L86 58 L98 46 L112 64 L112 112 L8 112Z" fill="#5b6a6e" />
      <path d="M64 30 L86 58 L98 46 L112 64 L112 112 L76 112 Q80 70 64 30Z" fill="#3b4649" />
      <path d="M30 40 L37 49.5 L33 48 L28 51 L24 48Z" fill="#fff" />
      <path d="M64 30 L72 40.5 L67 39 L62 42 L57 39Z" fill="#fff" />
      <path d="M98 46 L103 52.5 L99 51.5 L95 53Z" fill="#fff" />
      <path d="M8 84 Q60 72 112 82 L112 112 L8 112Z" fill="#e9f3fb" />
      {/* ramp: in-run curving down to the take-off, then the landing hill */}
      <path d="M22 44 Q24 42 27 44 L54 78 Q56 80 60 80 L60 84 Q52 84 48 80 L20 47 Q20 45 22 44Z" fill="#fff" />
      <path d="M20 47 L48 80 Q52 84 60 84 L60 86 Q51 86 46 82 L19 50Z" fill="#cfe0ee" />
      <rect x="22" y="47" width="4" height="36" rx="1.5" fill="#c7834a" />
      <rect x="40" y="68" width="4" height="16" rx="1.5" fill="#c7834a" />
      <path d="M60 86 Q84 88 112 108 L112 112 L58 112Z" fill="#fff" />
      {/* jumper in a V */}
      <g transform="translate(72 56) rotate(-18) scale(1.6)">
        <path d="M-12 6 L2 2 L3.5 4 L-11 8Z" fill="#3a8ef0" />
        <path d="M-12 -2 L2 2 L1.2 4 L-12.5 0.5Z" fill="#2568c4" />
        <rect x="-3" y="-6" width="12" height="5" rx="2.5" fill="#ff5c5c" />
        <circle cx="11" cy="-4" r="3.2" fill="#ffbd2e" />
      </g>
    </>
  ),
  // April: Bled, the island church on the lake under green hills and peaks
  () => (
    <>
      <path d="M8 66 L28 40 L44 56 L62 34 L84 60 L112 46 L112 76 L8 76Z" fill="#5b6a6e" />
      <path d="M62 34 L69 42.5 L64 41.5 L60 44 L56 41.5Z" fill="#fff" />
      <path d="M28 40 L34 47.5 L30 46.5 L25 49 Z" fill="#fff" />
      <path d="M8 72 Q34 56 60 68 Q86 58 112 70 L112 84 L8 84Z" fill="#3cc062" />
      <path d="M60 68 Q86 58 112 70 L112 84 L80 84Z" fill="#24934a" />
      <rect x="8" y="78" width="104" height="40" fill="#12b3ae" />
      <rect x="8" y="94" width="104" height="24" fill="#0a8783" />
      <path d="M24 89 h12 M70 100 h16 M44 104 h10" stroke="#c6f1ee" strokeWidth="2.4" strokeLinecap="round" />
      {/* island */}
      <ellipse cx="60" cy="81" rx="24" ry="7" fill="#24934a" />
      <path d="M38 81 Q40 72 50 72 Q52 66 60 67 Q70 66 72 72 Q82 72 82 81Z" fill="#3cc062" />
      <circle cx="44" cy="74" r="5" fill="#24934a" />
      <circle cx="77" cy="74" r="5.5" fill="#24934a" />
      {/* church: nave, roof, tower with a pointed roof */}
      <rect x="50" y="62" width="16" height="10" rx="1.5" fill="#fff" />
      <path d="M48 63 L58 56 L68 63Z" fill="#ff5c5c" />
      <path d="M58 56 L68 63 L60 63Z" fill="#d93b3f" />
      <rect x="62" y="46" width="7" height="26" rx="1.5" fill="#fff" />
      <rect x="66" y="46" width="3" height="26" fill="#e3e7e8" />
      <path d="M61 47 L65.5 34 L70 47Z" fill="#ff5c5c" />
      <path d="M65.5 34 L70 47 L65.5 47Z" fill="#d93b3f" />
      <rect x="64" y="51" width="3" height="4" rx="1.5" fill="#3b4649" />
    </>
  ),
  // May: the Carniolan bee over a honeycomb
  () => (
    <>
      {[
        [32, 40], [52, 30], [72, 40], [92, 30], [32, 64], [52, 54], [72, 64], [92, 54], [32, 88], [52, 78], [72, 88], [92, 78], [52, 102], [72, 112], [12, 54], [12, 78],
      ].map(([x, y], i) => (
        <path key={i} transform={`translate(${x} ${y})`} d="M-10 0 L-5 -8.7 L5 -8.7 L10 0 L5 8.7 L-5 8.7Z" fill={i % 3 === 0 ? '#ffbd2e' : '#ffe08a'} />
      ))}
      <path d="M62 88 L67 79.3 L77 79.3 L82 88 L77 96.7 L67 96.7Z" fill="#e0930a" />
      {/* wings */}
      <ellipse cx="52" cy="44" rx="10" ry="14" transform="rotate(-30 52 44)" fill="#ffffff" />
      <ellipse cx="68" cy="42" rx="9" ry="13" transform="rotate(25 68 42)" fill="#e9f3fb" />
      {/* body: grey-brown Carniolan stripes */}
      <ellipse cx="60" cy="64" rx="20" ry="15" fill="#8a7a66" />
      <path d="M48 52.5 Q52 64 48 76" stroke="#3b4649" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M60 49 Q64 64 60 79" stroke="#3b4649" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M71.5 52 Q75 64 71.5 76" stroke="#3b4649" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M40 66 Q42 76 52 78 Q46 72 40 66Z" fill="#6b5d4c" />
      <path d="M80 62 L88 64 L80 67Z" fill="#3b4649" />
      {/* head */}
      <circle cx="38" cy="60" r="10" fill="#3b4649" />
      <circle cx="35" cy="58" r="3.4" fill="#fff" />
      <circle cx="34.3" cy="58.6" r="1.7" fill="#262f31" />
      <path d="M36 51 Q32 42 26 42" stroke="#3b4649" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M41 51 Q42 42 47 39" stroke="#3b4649" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <circle cx="26" cy="42" r="2" fill="#3b4649" />
      <circle cx="47" cy="39" r="2" fill="#3b4649" />
    </>
  ),
  // June: Lent, the Water Tower on the Drava with festival bunting
  () => (
    <>
      <path d="M8 36 Q34 44 60 38 Q86 32 112 40" stroke="#5b6a6e" strokeWidth="1.4" fill="none" />
      {[16, 26, 36, 46, 56, 66, 76, 86, 96, 106].map((x, i) => {
        const y = 38 + Math.sin((x - 8) / 16) * 2.2;
        return <path key={x} d={`M${x - 4} ${y} L${x + 4} ${y} L${x} ${y + 8}Z`} fill={['#ff5c5c', '#ffbd2e', '#3a8ef0', '#3cc062'][i % 4]} />;
      })}
      <path d="M8 70 Q30 62 50 66 L112 64 L112 82 L8 82Z" fill="#3cc062" />
      {/* riverside wall */}
      <rect x="8" y="76" width="104" height="10" fill="#f7cf9c" />
      <rect x="8" y="83" width="104" height="3" fill="#e9a868" />
      {/* the tower: round body, windows, conical roof */}
      <rect x="44" y="48" width="28" height="36" rx="2" fill="#fff3d1" />
      <rect x="60" y="48" width="12" height="36" fill="#f7cf9c" />
      <path d="M40 50 Q58 22 58 22 Q58 22 76 50Z" fill="#ff5c5c" />
      <path d="M58 22 L76 50 L60 50Z" fill="#d93b3f" />
      {/* a ring of small slit windows under the roof, and a low arched door off-centre */}
      <rect x="47" y="53" width="3" height="6" rx="1.5" fill="#3b4649" />
      <rect x="54" y="53" width="3" height="6" rx="1.5" fill="#3b4649" />
      <rect x="61" y="53" width="3" height="6" rx="1.5" fill="#3b4649" />
      <rect x="68" y="53" width="3" height="6" rx="1.5" fill="#a86800" />
      <rect x="44" y="62" width="28" height="2.4" fill="#e9a868" />
      <path d="M48 84 v-8 a4 4 0 0 1 8 0 v8Z" fill="#5b6a6e" />
      {/* plane tree and the Drava */}
      <circle cx="26" cy="64" r="11" fill="#3cc062" />
      <circle cx="30" cy="68" r="8" fill="#24934a" />
      <rect x="24" y="72" width="4" height="8" rx="1.5" fill="#c7834a" />
      <circle cx="92" cy="66" r="9" fill="#24934a" />
      <rect x="8" y="86" width="104" height="30" fill="#12b3ae" />
      <rect x="8" y="98" width="104" height="18" fill="#0a8783" />
      <path d="M20 92 h14 M66 94 h18 M40 104 h12" stroke="#c6f1ee" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  // July: Triglav, the three heads with snow, a meadow and the little summit tower
  () => (
    <>
      <circle cx="30" cy="34" r="7" fill="#fff0c4" />
      <path d="M8 84 L34 56 L44 62 L60 30 L68 40 L74 34 L94 62 L112 58 L112 112 L8 112Z" fill="#afb9bb" />
      <path d="M60 30 L68 40 L74 34 L94 62 L112 58 L112 112 L72 112 Q80 70 60 30Z" fill="#8c9a9e" />
      <path d="M60 30 L66.5 42.5 L62 40 L58 44 L53.5 43.5Z" fill="#fff" />
      <path d="M74 34 L79 41 L75 40 L71 42 L68.5 40Z" fill="#fff" />
      <path d="M34 56 L39 59.8 L35.5 60.5 L30 61Z" fill="#fff" />
      <rect x="58" y="24" width="4" height="7" rx="1" fill="#5b6a6e" />
      <path d="M57 25 L60 21 L63 25Z" fill="#3b4649" />
      <path d="M8 90 Q40 78 70 86 Q92 80 112 86 L112 112 L8 112Z" fill="#3cc062" />
      <path d="M70 86 Q92 80 112 86 L112 112 L84 112Z" fill="#24934a" />
      {/* edelweiss-ish flowers */}
      {[
        [28, 96], [46, 100], [90, 98],
      ].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-3" rx="1.8" ry="3" transform={`rotate(${a})`} fill="#fff" />
          ))}
          <circle r="1.6" fill="#ffbd2e" />
        </g>
      ))}
    </>
  ),
  // August: Piran, the bell tower and red roofs on the sea at sunset
  () => (
    <>
      <circle cx="84" cy="64" r="12" fill="#ffbd2e" />
      <rect x="8" y="76" width="104" height="40" fill="#3a8ef0" />
      <rect x="8" y="92" width="104" height="24" fill="#2568c4" />
      <path d="M74 82 h20 M80 88 h10 M22 98 h14" stroke="#dbeafe" strokeWidth="2.4" strokeLinecap="round" />
      {/* houses on the point */}
      <path d="M8 66 L18 60 L28 66 L28 80 L8 80Z" fill="#f7cf9c" />
      <path d="M8 66 L18 60 L28 66Z" fill="#ff5c5c" />
      <path d="M26 70 L38 63 L50 70 L50 82 L26 82Z" fill="#fff3d1" />
      <path d="M26 70 L38 63 L50 70Z" fill="#d93b3f" />
      <path d="M48 72 L58 66 L68 72 L68 82 L48 82Z" fill="#ffe6cc" />
      <path d="M48 72 L58 66 L68 72Z" fill="#ff5c5c" />
      <rect x="14" y="70" width="3" height="4" rx="1" fill="#c7834a" />
      <rect x="33" y="74" width="3" height="4" rx="1" fill="#c7834a" />
      <rect x="55" y="75" width="3" height="4" rx="1" fill="#c7834a" />
      {/* bell tower */}
      <rect x="36" y="32" width="10" height="38" rx="1" fill="#fff3d1" />
      <rect x="42" y="32" width="4" height="38" fill="#f7cf9c" />
      <rect x="38" y="38" width="6" height="6" rx="3" fill="#a86800" />
      <path d="M35 33 L41 20 L47 33Z" fill="#c7834a" />
      <path d="M41 20 L47 33 L41 33Z" fill="#a86800" />
      <rect x="8" y="80" width="64" height="4" rx="2" fill="#e9a868" />
      {/* a sail */}
      <path d="M96 86 L96 70 L104 86Z" fill="#fff" />
      <path d="M92 86 h14 l-2 3 h-10Z" fill="#c7834a" />
    </>
  ),
  // September: the Old Vine, a twisted trunk along a wall with dark grape bunches
  () => (
    <>
      <rect x="8" y="18" width="104" height="100" fill="#fff3d1" />
      <rect x="8" y="18" width="104" height="6" fill="#f7cf9c" />
      <path d="M8 34 h104 M8 52 h104" stroke="#f7cf9c" strokeWidth="1.6" />
      {/* trunk */}
      <path d="M50 112 Q44 96 54 86 Q64 76 56 64 Q50 54 60 46 L66 50 Q58 56 63 64 Q72 78 60 90 Q52 98 58 112Z" fill="#8a6440" />
      <path d="M60 46 L66 50 Q58 56 63 64 Q72 78 60 90 Q52 98 58 112 L54 112 Q50 98 58 88 Q68 76 59 64 Q54 56 60 46Z" fill="#6b4a2e" />
      <path d="M62 48 Q80 40 104 42" stroke="#8a6440" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M60 48 Q40 40 16 44" stroke="#8a6440" strokeWidth="4" fill="none" strokeLinecap="round" />
      {/* leaves */}
      {[
        [28, 40, -20], [88, 38, 15], [46, 38, 0],
      ].map(([x, y, r]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d="M0 -10 Q6 -10 7 -4 Q12 -2 9 4 Q8 10 0 9 Q-8 10 -9 4 Q-12 -2 -7 -4 Q-6 -10 0 -10Z" fill="#3cc062" />
          <path d="M0 -10 Q6 -10 7 -4 Q12 -2 9 4 Q8 10 0 9Z" fill="#24934a" />
        </g>
      ))}
      {/* grape bunches */}
      {[
        [34, 52, 1], [82, 50, 1.15],
      ].map(([bx, by, s]) => (
        <g key={bx} transform={`translate(${bx} ${by}) scale(${s})`}>
          {[
            [-6, 0], [0, 0], [6, 0], [-3, 5.5], [3, 5.5], [-6, 11], [0, 11], [6, 11], [-3, 16.5], [3, 16.5], [0, 22],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="3.6" fill={i % 3 === 1 ? '#3d3a6e' : '#4d4a8c'} />
          ))}
          <circle cx="-7" cy="-1" r="1.1" fill="#8f8cc8" />
          <circle cx="-1" cy="10" r="1.1" fill="#8f8cc8" />
          <rect x="-0.9" y="-7" width="1.8" height="6" rx="0.9" fill="#6b4a2e" />
        </g>
      ))}
    </>
  ),
  // October: the Drava, a timber raft under the old bridge, autumn trees
  () => (
    <>
      {/* autumn trees on the far bank, above the bridge */}
      <circle cx="26" cy="30" r="9" fill="#ff8a1f" />
      <circle cx="32" cy="34" r="6" fill="#d9650a" />
      <circle cx="94" cy="30" r="10" fill="#ffbd2e" />
      <circle cx="88" cy="35" r="6" fill="#e0930a" />
      <circle cx="60" cy="34" r="7" fill="#ff8a1f" />
      <rect x="8" y="36" width="104" height="5" fill="#f7cf9c" />
      {/* bridge: deck and three arches */}
      <rect x="8" y="40" width="104" height="8" rx="2" fill="#e9a868" />
      <rect x="8" y="46" width="104" height="3" fill="#c7834a" />
      <path d="M8 49 h104 v22 h-6 Q100 54 86 54 Q72 54 70 71 h-20 Q48 54 34 54 Q20 54 14 71 h-6Z" fill="#f7cf9c" />
      <path d="M70 71 Q72 54 86 54 Q100 54 106 71 h-4 Q98 58 86 58 Q74 58 74 71Z" fill="#e9a868" />
      <path d="M14 71 Q20 54 34 54 Q48 54 50 71 h-4 Q44 58 34 58 Q22 58 18 71Z" fill="#e9a868" />
      {/* river */}
      <rect x="8" y="70" width="104" height="46" fill="#12b3ae" />
      <rect x="8" y="90" width="104" height="26" fill="#0a8783" />
      <path d="M18 78 h12 M84 80 h16 M30 102 h12 M82 104 h12" stroke="#c6f1ee" strokeWidth="2.4" strokeLinecap="round" />
      {/* raft: logs, a raftsman with a long oar */}
      <g transform="translate(60 88)">
        <rect x="-22" y="-4" width="44" height="5" rx="2.5" fill="#c7834a" />
        <rect x="-22" y="0" width="44" height="5" rx="2.5" fill="#a86800" />
        <circle cx="-22" cy="-1.5" r="2.5" fill="#f7cf9c" />
        <circle cx="-22" cy="2.5" r="2.5" fill="#e9a868" />
        <path d="M8 -4 L24 -22" stroke="#6b4a2e" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="-2" y="-16" width="8" height="12" rx="3" fill="#ff5c5c" />
        <circle cx="2" cy="-20" r="4" fill="#f7cf9c" />
        <path d="M-2.5 -21 Q2 -27 6.5 -21Z" fill="#3b4649" />
      </g>
    </>
  ),
  // November: the kozolec (hayrack) with hay between the slats, on a meadow
  () => (
    <>
      <circle cx="94" cy="34" r="6" fill="#fff0c4" />
      <path d="M8 84 Q40 74 70 80 Q92 76 112 80 L112 112 L8 112Z" fill="#3cc062" />
      <path d="M70 80 Q92 76 112 80 L112 112 L86 112Z" fill="#24934a" />
      {/* roof */}
      <path d="M24 44 L60 30 L96 44 L94 48 L26 48Z" fill="#a86800" />
      <path d="M60 30 L96 44 L94 48 L60 48Z" fill="#8a5200" />
      {/* posts */}
      {[30, 50, 70, 90].map((x) => (
        <rect key={x} x={x - 2.5} y="46" width="5" height="40" rx="1.5" fill="#8a6440" />
      ))}
      {/* slats with hay hanging over them */}
      {[54, 62, 70, 78].map((y, i) => (
        <g key={y}>
          <path d={`M28 ${y} h64 v4 q-8 3 -16 0 q-8 3 -16 0 q-8 3 -16 0 q-8 3 -16 0Z`} fill={i % 2 ? '#ffbd2e' : '#ffe08a'} />
          <rect x="27" y={y - 1.5} width="66" height="2.4" rx="1.2" fill="#c7834a" />
        </g>
      ))}
      {/* falling leaves */}
      <ellipse cx="18" cy="56" rx="2.6" ry="1.4" transform="rotate(30 18 56)" fill="#ff8a1f" />
      <ellipse cx="102" cy="62" rx="2.6" ry="1.4" transform="rotate(-20 102 62)" fill="#e0930a" />
      <ellipse cx="40" cy="30" rx="2.4" ry="1.3" transform="rotate(10 40 30)" fill="#ff8a1f" />
    </>
  ),
  // December: potica, the rolled walnut cake with a cut slice showing the spiral, and snow
  () => (
    <>
      <Flake x={26} y={36} />
      <Flake x={44} y={26} r={1.3} />
      <Flake x={84} y={28} />
      <Flake x={98} y={44} r={1.3} />
      {/* plate */}
      <ellipse cx="60" cy="92" rx="40" ry="9" fill="#e3e7e8" />
      <ellipse cx="60" cy="90" rx="40" ry="8" fill="#fff" />
      {/* the loaf (ring-shaped, seen from the side) */}
      <path d="M22 86 Q20 60 44 56 L76 56 Q100 60 98 86Z" fill="#c7834a" />
      <path d="M22 86 Q20 60 44 56 L50 56 Q32 62 34 86Z" fill="#e9a868" />
      <path d="M30 62 Q40 58 50 60" stroke="#e9a868" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* the cut face: dough with the walnut spiral */}
      <circle cx="74" cy="72" r="17" fill="#fff3d1" />
      <path d="M74 72 m0 -2 a2 2 0 1 1 -2 2 a5 5 0 0 1 5 -5 a8 8 0 0 1 8 8 a11 11 0 0 1 -11 11 a14 14 0 0 1 -14 -14" fill="none" stroke="#8a6440" strokeWidth="3" strokeLinecap="round" />
      {/* sugar dusting */}
      <circle cx="40" cy="62" r="1.2" fill="#fff" />
      <circle cx="48" cy="58.5" r="1" fill="#fff" />
      <circle cx="58" cy="58" r="1.2" fill="#fff" />
      {/* a small sprig of holly-like leaves in the national red-and-green */}
      <path d="M28 52 Q22 46 26 42 Q30 46 28 52Z" fill="#3cc062" />
      <path d="M30 52 Q36 46 34 41 Q28 46 30 52Z" fill="#24934a" />
      <circle cx="29" cy="53" r="2.4" fill="#ff5c5c" />
    </>
  ),
];

export function Medallion({ month, size = 96, muted, style, className }: { month: number; size?: number; muted?: boolean; style?: CSSProperties; className?: string }) {
  const id = useId().replace(/:/g, '');
  const m = MONTH_MEDALS[((month % 12) + 12) % 12];
  const Scene = SCENES[((month % 12) + 12) % 12];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={`${m.name} medallion`}
      className={className}
      style={{ display: 'block', flex: 'none', overflow: 'visible', ...(muted ? { filter: 'grayscale(1) brightness(1.12) contrast(0.8)', opacity: 0.5 } : null), ...style }}
    >
      <defs>
        <clipPath id={`f${id}`}>
          <circle cx="60" cy="60" r="43" />
        </clipPath>
      </defs>
      {/* rim: shadow, base, inner ring, highlight */}
      <path d={RIM_SHADE} fill={RIM.shade} />
      <path d={RIM_PATH} fill={RIM.base} />
      <circle cx="60" cy="60" r="46.5" fill={RIM.inner} />
      <path d="M22 44 A41 41 0 0 1 52 16.6 L53 21.4 A36 36 0 0 0 26.6 45.8Z" fill={RIM.hi} />
      {/* face + scene */}
      <circle cx="60" cy="60" r="43" fill={m.face} />
      <g clipPath={`url(#f${id})`}>{Scene()}</g>
    </svg>
  );
}

/** "December" from a 'YYYY-MM' key. */
export function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en', { month: 'long' });
}

/** Zero-based month index from a 'YYYY-MM' key. */
export const monthIndex = (month: string) => Number(month.slice(5, 7)) - 1;
