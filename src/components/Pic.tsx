/**
 * Picture-card illustrations. 100×100 grid, flat shapes, base / shadow / highlight tones,
 * same corner rounding as the icon set. No outlines.
 */
import type { ReactElement } from 'react';
import type { PicId } from '../content/picIds';

const P = {
  gold: '#ffbd2e',
  goldS: '#e0930a',
  goldL: '#fff0c4',
  green: '#3cc062',
  greenS: '#24934a',
  sea: '#3a8ef0',
  seaS: '#2568c4',
  seaL: '#dbeafe',
  soca: '#12b3ae',
  socaS: '#0a8783',
  socaL: '#c6f1ee',
  ember: '#ff8a1f',
  emberS: '#d9650a',
  poppy: '#ff5c5c',
  ink: '#17343d',
  crust: '#e3a04f',
  crustS: '#b9772e',
  crustL: '#f8d595',
  skin: '#f8d2b3',
  skinS: '#e8b48e',
  white: '#ffffff',
  mist: '#e7eff0',
};

const DOTS: Record<number, [number, number][]> = {};
for (let n = 1; n <= 10; n++) {
  const pts: [number, number][] = [];
  const perRow = n <= 5 ? n : 5;
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    const count = row === 0 ? perRow : n - 5;
    pts.push([50 - ((count - 1) * 9) / 2 + col * 9, 79 + row * 7.5 - (n > 5 ? 4.5 : 0)]);
  }
  DOTS[n] = pts;
}

function NumberPic({ n }: { n: number }) {
  return (
    <g>
      <rect x="18" y="10" width="64" height="84" rx="18" fill={P.soca} />
      <path d="M19 86h62a14 14 0 0 1-11 8H30a14 14 0 0 1-11-8Z" fill={P.socaS} />
      <rect x="24" y="16" width="52" height="55" rx="14" fill={P.white} />
      <text x="50" y="61" textAnchor="middle" fontFamily="'Fredoka', sans-serif" fontWeight={800} fontSize={n === 10 ? 40 : 46} fill={P.ink}>
        {n}
      </text>
      {DOTS[n].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y + 2} r="2.9" fill={P.gold} />
      ))}
    </g>
  );
}

function Sign({ rotate }: { rotate: number }) {
  return (
    <g>
      <ellipse cx="50" cy="90" rx="22" ry="4" fill={P.mist} />
      <rect x="46" y="54" width="8" height="36" rx="4" fill="#9bb2b6" />
      <circle cx="50" cy="40" r="30" fill={P.sea} />
      <path d="M80 40a30 30 0 0 1-52 20 30 30 0 0 0 40-42 30 30 0 0 1 12 22Z" fill={P.seaS} />
      <g transform={`rotate(${rotate} 50 40)`}>
        <path d="M50 18 66 36H56V60H44V36H34Z" fill="#fff" />
      </g>
    </g>
  );
}

const PICS: Record<PicId, () => ReactElement> = {
  sunrise: () => (
    <g>
      <g stroke={P.gold} strokeWidth="5" strokeLinecap="round">
        <path d="M50 18v8M24 30l6 6M76 30l-6 6M14 54h8M78 54h8" />
      </g>
      <path d="M22 62a28 28 0 0 1 56 0Z" fill={P.gold} />
      <path d="M50 34a28 28 0 0 1 28 28H62a20 20 0 0 0-12-26Z" fill={P.goldS} />
      <path d="M8 86 30 58l12 14 14-18 36 32Z" fill={P.green} />
      <path d="M56 54l36 32H66l8-8Z" fill={P.greenS} />
      <path d="M50 58 56 54l6 6-6 3Z" fill={P.white} />
      <rect x="6" y="84" width="88" height="8" rx="4" fill={P.greenS} />
    </g>
  ),
  sun: () => (
    <g>
      <g stroke={P.gold} strokeWidth="6" strokeLinecap="round">
        <path d="M50 8v10M50 82v10M8 50h10M82 50h10M20 20l7 7M73 73l7 7M80 20l-7 7M27 73l-7 7" />
      </g>
      <circle cx="50" cy="50" r="24" fill={P.gold} />
      <path d="M74 50a24 24 0 0 1-40 18 24 24 0 0 0 30-36 24 24 0 0 1 10 18Z" fill={P.goldS} />
      <circle cx="42" cy="42" r="6" fill={P.goldL} />
    </g>
  ),
  evening: () => (
    <g>
      <circle cx="50" cy="60" r="26" fill={P.ember} />
      <path d="M76 60a26 26 0 0 1-2 10H26a26 26 0 0 1 24-36 26 26 0 0 0 26 26Z" fill={P.emberS} opacity="0.5" />
      <path d="M4 70h92v18a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6Z" fill={P.sea} />
      <path d="M18 78h22M54 78h28M30 86h40" stroke={P.seaL} strokeWidth="4" strokeLinecap="round" />
      <path d="M78 14a10 10 0 1 0 8 16 12 12 0 0 1-8-16Z" fill={P.goldL} />
    </g>
  ),
  night: () => (
    <g>
      <circle cx="50" cy="50" r="42" fill="#24476b" />
      <path d="M92 50a42 42 0 0 1-72 30 42 42 0 0 0 60-58 42 42 0 0 1 12 28Z" fill="#1b3958" />
      <path d="M58 24a24 24 0 1 0 18 38 28 28 0 0 1-18-38Z" fill={P.goldL} />
      <path d="M58 24a24 24 0 0 0 0 46 28 28 0 0 1 0-46Z" fill={P.gold} opacity="0.5" />
      <g fill={P.white}>
        <circle cx="70" cy="30" r="2.6" />
        <circle cx="30" cy="30" r="2" />
        <circle cx="76" cy="58" r="2" />
        <path d="M24 60l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" />
      </g>
    </g>
  ),
  wave: () => (
    <g>
      <g stroke={P.soca} strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M14 30a22 22 0 0 1 10-14M10 44a32 32 0 0 1 4-8M80 70a22 22 0 0 1-10 14M88 58a32 32 0 0 1-4 8" />
      </g>
      <g transform="rotate(-18 50 54)">
        <rect x="30" y="20" width="10" height="34" rx="5" fill={P.skin} />
        <rect x="41" y="14" width="10" height="40" rx="5" fill={P.skin} />
        <rect x="52" y="16" width="10" height="38" rx="5" fill={P.skin} />
        <rect x="63" y="24" width="9" height="30" rx="4.5" fill={P.skin} />
        <path d="M30 46h42v14c0 14-8 24-21 24S30 74 30 60Z" fill={P.skin} />
        <path d="M72 46v14c0 14-8 24-21 24 8-4 13-12 13-24V46Z" fill={P.skinS} />
        <rect x="18" y="44" width="10" height="26" rx="5" transform="rotate(-35 23 57)" fill={P.skin} />
      </g>
    </g>
  ),
  bread: () => (
    <g>
      <ellipse cx="50" cy="82" rx="38" ry="6" fill={P.mist} />
      <path d="M12 62c0-20 16-34 38-34s38 14 38 34c0 10-6 18-14 18H26c-8 0-14-8-14-18Z" fill={P.crust} />
      <path d="M88 62c0 10-6 18-14 18H26c-6 0-11-4-13-10 18 6 48 6 62-6 6-6 10-14 10-22 2 6 3 13 3 20Z" fill={P.crustS} />
      <g stroke={P.crustL} strokeWidth="5" strokeLinecap="round">
        <path d="M32 44l8 10M48 40l8 10M64 44l7 9" />
      </g>
    </g>
  ),
  croissant: () => (
    <g>
      <ellipse cx="50" cy="82" rx="38" ry="6" fill={P.mist} />
      <path d="M8 64c4-14 14-22 24-26l6 34c-12 0-22-2-30-8Z" fill={P.crust} />
      <path d="M92 64c-4-14-14-22-24-26l-6 34c12 0 22-2 30-8Z" fill={P.crust} />
      <path d="M30 40c6-8 14-12 20-12s14 4 20 12l-6 34H36Z" fill={P.crustL} />
      <path d="M36 42c4 10 4 22 2 32M64 42c-4 10-4 22-2 32" stroke={P.crustS} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <path d="M92 64c-8 6-18 8-30 8l2-10c10 2 20 2 28 2Z" fill={P.crustS} />
      <path d="M8 64c8 6 18 8 30 8l-2-10c-10 2-20 2-28 2Z" fill={P.crustS} />
      <ellipse cx="46" cy="38" rx="8" ry="3" fill={P.white} opacity="0.6" />
    </g>
  ),
  burek: () => (
    <g>
      <ellipse cx="50" cy="56" rx="42" ry="30" fill="#c9d8da" />
      <ellipse cx="50" cy="52" rx="42" ry="30" fill={P.mist} />
      <ellipse cx="50" cy="52" rx="34" ry="23" fill={P.crust} />
      <path d="M50 52m-4 0a4 3 0 1 1 8 0a10 7 0 1 1-18 0a16 11 0 1 1 30 0a22 15 0 1 1-42 0a28 19 0 1 1 54 0" stroke={P.crustL} strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <path d="M84 52a34 23 0 0 1-56 17c18 4 40 0 52-14a34 23 0 0 0 4-3Z" fill={P.crustS} opacity="0.6" />
    </g>
  ),
  coffee: () => (
    <g>
      <g stroke={P.mist} strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M40 12c-4 6 4 10 0 16M54 10c-4 6 4 10 0 16" />
      </g>
      <ellipse cx="48" cy="82" rx="38" ry="8" fill={P.mist} />
      <ellipse cx="48" cy="79" rx="30" ry="6" fill="#c9d8da" />
      <path d="M76 44h4a10 10 0 0 1 0 20h-6" stroke={P.poppy} strokeWidth="6" fill="none" />
      <path d="M20 36h56v22c0 12-10 20-22 20H42c-12 0-22-8-22-20Z" fill={P.poppy} />
      <path d="M76 36v22c0 12-10 20-22 20h-6c12-2 20-10 20-22V36Z" fill="#d93b3f" />
      <ellipse cx="48" cy="36" rx="28" ry="6" fill="#8a5634" />
      <ellipse cx="44" cy="35" rx="10" ry="2" fill="#b07650" />
    </g>
  ),
  tea: () => (
    <g>
      <g stroke={P.mist} strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M44 10c-4 6 4 10 0 16" />
      </g>
      <path d="M72 42h6a11 11 0 0 1 0 22h-8" stroke={P.soca} strokeWidth="7" fill="none" />
      <path d="M18 32h56v38c0 8-6 14-14 14H32c-8 0-14-6-14-14Z" fill={P.soca} />
      <path d="M74 32v38c0 8-6 14-14 14h-6c8 0 12-6 12-14V32Z" fill={P.socaS} />
      <rect x="18" y="32" width="56" height="7" fill={P.socaL} />
      <path d="M58 30v18" stroke={P.ink} strokeWidth="2" />
      <rect x="52" y="48" width="12" height="12" rx="3" fill={P.gold} />
      <path d="M28 46v26" stroke={P.socaL} strokeWidth="4" strokeLinecap="round" opacity="0.7" />
    </g>
  ),
  water: () => (
    <g>
      <ellipse cx="50" cy="88" rx="26" ry="5" fill={P.mist} />
      <path d="M24 14h52l-6 68c-1 4-4 6-8 6H38c-4 0-7-2-8-6Z" fill={P.seaL} />
      <path d="M27 40h46l-3 42c-1 4-4 6-8 6H38c-4 0-7-2-8-6Z" fill={P.sea} />
      <path d="M73 40l-3 42c-1 4-4 6-8 6h-4c4 0 6-2 6-6l4-42Z" fill={P.seaS} />
      <path d="M34 48l2 30" stroke={P.white} strokeWidth="4" strokeLinecap="round" opacity="0.6" />
      <circle cx="56" cy="56" r="3" fill={P.white} opacity="0.6" />
      <circle cx="48" cy="68" r="2" fill={P.white} opacity="0.6" />
    </g>
  ),
  milk: () => (
    <g>
      <ellipse cx="50" cy="90" rx="28" ry="5" fill={P.mist} />
      <path d="M30 30 40 12h20l10 18v54a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4Z" fill={P.white} />
      <path d="M70 30v54a4 4 0 0 1-4 4h-8V30L48 12h12Z" fill="#dce9ea" />
      <rect x="38" y="6" width="24" height="8" rx="3" fill={P.sea} />
      <path d="M30 54h28v34H34a4 4 0 0 1-4-4Z" fill={P.sea} />
      <path d="M58 54h12v30a4 4 0 0 1-4 4h-8Z" fill={P.seaS} />
      <path d="M34 66c6-6 10 4 16-2" stroke={P.white} strokeWidth="4" strokeLinecap="round" fill="none" />
    </g>
  ),
  juice: () => (
    <g>
      <ellipse cx="50" cy="88" rx="26" ry="5" fill={P.mist} />
      <path d="M58 6l-6 40" stroke={P.poppy} strokeWidth="6" strokeLinecap="round" />
      <path d="M24 26h52l-6 56c-1 4-4 6-8 6H38c-4 0-7-2-8-6Z" fill={P.goldL} />
      <path d="M26 38h48l-4 44c-1 4-4 6-8 6H38c-4 0-7-2-8-6Z" fill={P.ember} />
      <path d="M74 38l-4 44c-1 4-4 6-8 6h-4c4 0 6-2 6-6l4-44Z" fill={P.emberS} />
      <circle cx="76" cy="28" r="12" fill={P.gold} />
      <path d="M76 18v20M66 28h20" stroke={P.goldS} strokeWidth="2.5" />
      <path d="M34 46l2 30" stroke={P.white} strokeWidth="4" strokeLinecap="round" opacity="0.5" />
    </g>
  ),
  roll: () => (
    <g>
      <ellipse cx="50" cy="82" rx="36" ry="6" fill={P.mist} />
      <circle cx="50" cy="50" r="32" fill={P.crust} />
      <path d="M82 50a32 32 0 0 1-56 21c22 8 44-4 50-28a32 32 0 0 1 6 7Z" fill={P.crustS} />
      <g stroke={P.crustL} strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M50 50c-6-8-6-18 0-24M50 50c8-4 18-2 22 4M50 50c2 8-2 18-8 22M50 50c-8 2-16 0-22-6" />
      </g>
      <circle cx="50" cy="50" r="4" fill={P.crustL} />
    </g>
  ),
  coin: () => (
    <g>
      <circle cx="54" cy="56" r="32" fill={P.goldS} />
      <circle cx="48" cy="50" r="32" fill={P.gold} />
      <circle cx="48" cy="50" r="24" fill={P.goldS} opacity="0.35" />
      <text x="48" y="62" textAnchor="middle" fontFamily="'Fredoka', sans-serif" fontWeight={800} fontSize="34" fill={P.goldL}>
        €
      </text>
      <path d="M26 36a26 26 0 0 1 14-12" stroke={P.goldL} strokeWidth="4" strokeLinecap="round" fill="none" />
    </g>
  ),
  card: () => (
    <g>
      <rect x="10" y="24" width="80" height="54" rx="10" fill={P.seaS} transform="rotate(-8 50 51)" />
      <rect x="10" y="28" width="80" height="54" rx="10" fill={P.sea} />
      <rect x="10" y="38" width="80" height="10" fill={P.ink} />
      <rect x="20" y="56" width="16" height="12" rx="3" fill={P.gold} />
      <rect x="44" y="62" width="34" height="5" rx="2.5" fill={P.seaL} />
    </g>
  ),
  student: () => (
    <g>
      <path d="M26 50v16c0 8 12 14 24 14s24-6 24-14V50Z" fill="#2c4a54" />
      <path d="M74 50v16c0 8-12 14-24 14 10-2 16-8 16-14V50Z" fill={P.ink} />
      <path d="M50 22 92 40 50 58 8 40Z" fill="#2c4a54" />
      <path d="M50 58 92 40 50 22l12 18Z" fill={P.ink} />
      <path d="M50 40 80 46v20" stroke={P.gold} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M76 66h8l-2 12h-4Z" fill={P.gold} />
      <circle cx="50" cy="40" r="3.5" fill={P.gold} />
    </g>
  ),
  bus: () => (
    <g>
      <rect x="12" y="20" width="76" height="58" rx="14" fill={P.sea} />
      <rect x="20" y="28" width="60" height="26" rx="6" fill={P.seaL} />
      <rect x="12" y="62" width="76" height="16" rx="8" fill={P.seaS} />
      <circle cx="28" cy="80" r="8" fill={P.ink} />
      <circle cx="72" cy="80" r="8" fill={P.ink} />
      <circle cx="24" cy="66" r="4" fill={P.gold} />
      <circle cx="76" cy="66" r="4" fill={P.gold} />
    </g>
  ),
  ticket: () => (
    <g>
      <path d="M12 30h76v12a8 8 0 0 0 0 16v12H12V58a8 8 0 0 0 0-16Z" fill={P.gold} />
      <path d="M64 30v40" stroke={P.goldS} strokeWidth="3" strokeDasharray="4 4" />
      <rect x="22" y="42" width="30" height="6" rx="3" fill={P.goldL} />
      <rect x="22" y="54" width="20" height="6" rx="3" fill={P.goldL} />
    </g>
  ),
  station: () => (
    <g>
      <rect x="46" y="20" width="8" height="70" rx="4" fill="#9bb2b6" />
      <circle cx="50" cy="26" r="18" fill={P.sea} />
      <rect x="39" y="16" width="22" height="16" rx="4" fill={P.white} />
      <rect x="42" y="19" width="16" height="6" rx="1.5" fill={P.sea} />
      <circle cx="44" cy="33" r="2.6" fill={P.white} />
      <circle cx="56" cy="33" r="2.6" fill={P.white} />
    </g>
  ),
  left: () => <Sign rotate={-90} />,
  right: () => <Sign rotate={90} />,
  straight: () => <Sign rotate={0} />,
  university: () => (
    <g>
      <ellipse cx="50" cy="88" rx="40" ry="5" fill={P.mist} />
      <path d="M10 36 50 14 90 36Z" fill={P.poppy} />
      <path d="M50 14 90 36H50Z" fill="#d93b3f" />
      <rect x="14" y="36" width="72" height="8" fill="#f0e3cf" />
      {[20, 36, 52, 68].map((x) => (
        <rect key={x} x={x} y="46" width="10" height="32" rx="2" fill="#f0e3cf" />
      ))}
      {[28, 44, 60].map((x) => (
        <rect key={x} x={x + 0.5} y="46" width="7" height="32" fill="#e0cfb4" />
      ))}
      <rect x="10" y="78" width="80" height="9" rx="2" fill="#e0cfb4" />
      <circle cx="50" cy="28" r="4" fill={P.gold} />
    </g>
  ),  bed: () => (
    <g>
      <ellipse cx="50" cy="86" rx="42" ry="5" fill={P.mist} />
      <rect x="10" y="30" width="10" height="54" rx="4" fill={P.crustS} />
      <rect x="80" y="50" width="10" height="34" rx="4" fill={P.crustS} />
      <rect x="14" y="56" width="72" height="18" rx="5" fill={P.sea} />
      <rect x="14" y="68" width="72" height="6" fill={P.seaS} />
      <rect x="20" y="44" width="22" height="14" rx="6" fill={P.white} />
      <path d="M44 56h40v-6a6 6 0 0 0-6-6H50a6 6 0 0 0-6 6Z" fill={P.seaL} />
    </g>
  ),
  key: () => (
    <g transform="rotate(-35 50 50)">
      <circle cx="30" cy="50" r="18" fill={P.gold} />
      <circle cx="30" cy="50" r="7" fill="#fff" />
      <path d="M46 46h40v8H46Z" fill={P.gold} />
      <path d="M46 54h40v-3H46Z" fill={P.goldS} />
      <rect x="70" y="54" width="7" height="12" rx="2" fill={P.goldS} />
      <rect x="80" y="54" width="6" height="9" rx="2" fill={P.goldS} />
      <path d="M18 44a14 14 0 0 1 8-8" stroke={P.goldL} strokeWidth="4" strokeLinecap="round" fill="none" />
    </g>
  ),
  toilet: () => (
    <g>
      <rect x="16" y="20" width="68" height="60" rx="14" fill={P.soca} />
      <rect x="16" y="64" width="68" height="16" rx="8" fill={P.socaS} />
      <text x="50" y="62" textAnchor="middle" fontFamily="'Fredoka', sans-serif" fontWeight={800} fontSize="30" fill="#fff">
        WC
      </text>
    </g>
  ),
  pharmacy: () => (
    <g>
      <rect x="18" y="18" width="64" height="64" rx="16" fill={P.green} />
      <path d="M82 50v16a16 16 0 0 1-16 16H50c18-4 28-16 32-32Z" fill={P.greenS} />
      <path d="M42 30h16v12h12v16H58v12H42V58H30V42h12Z" fill="#fff" />
    </g>
  ),
  kitchen: () => (
    <g>
      <ellipse cx="50" cy="86" rx="38" ry="5" fill={P.mist} />
      <path d="M16 46h68v8a28 28 0 0 1-28 28H44a28 28 0 0 1-28-28Z" fill={P.poppy} />
      <path d="M84 46v8a28 28 0 0 1-28 28h-6c18-2 26-16 26-36Z" fill="#d93b3f" />
      <rect x="12" y="40" width="76" height="8" rx="4" fill="#d93b3f" />
      <rect x="44" y="32" width="12" height="8" rx="3" fill="#d93b3f" />
      <g stroke={P.mist} strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M38 12c-4 6 4 10 0 16M54 10c-4 6 4 10 0 16" />
      </g>
    </g>
  ),  apple: () => (
    <g>
      <ellipse cx="50" cy="88" rx="30" ry="5" fill={P.mist} />
      <path d="M50 30c-10-8-34-6-34 22 0 20 14 34 24 34 4 0 6-2 10-2s6 2 10 2c10 0 24-14 24-34 0-28-24-30-34-22Z" fill={P.poppy} />
      <path d="M84 52c0 20-14 34-24 34-4 0-6-2-10-2 16-6 26-20 26-40 0-6-2-10-4-14 8 4 12 12 12 22Z" fill="#d93b3f" />
      <path d="M50 30c0-8 2-14 6-18" stroke="#8a5634" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M54 22c6-8 16-8 20-4-6 6-14 8-20 4Z" fill={P.green} />
      <ellipse cx="32" cy="44" rx="5" ry="8" transform="rotate(25 32 44)" fill="#fff" opacity="0.5" />
    </g>
  ),
  cheese: () => (
    <g>
      <ellipse cx="50" cy="84" rx="40" ry="5" fill={P.mist} />
      <path d="M12 50 70 26 90 50Z" fill={P.goldL} />
      <path d="M12 50h78v30H12Z" fill={P.gold} />
      <path d="M90 50v30H60c16-6 26-16 30-30Z" fill={P.goldS} />
      <circle cx="30" cy="64" r="6" fill={P.goldS} />
      <circle cx="52" cy="70" r="4" fill={P.goldS} />
      <circle cx="44" cy="58" r="3" fill={P.goldS} />
      <circle cx="72" cy="62" r="5" fill="#c97f05" />
    </g>
  ),
  banana: () => (
    <g>
      <ellipse cx="50" cy="86" rx="36" ry="5" fill={P.mist} />
      <path d="M18 40c4 30 30 44 64 30 4-2 4-6 0-6-26 6-44-6-54-28-2-4-10-2-10 4Z" fill={P.gold} />
      <path d="M82 64c4 0 4 4 0 6-30 12-54 2-62-22 12 18 34 24 62 16Z" fill={P.goldS} />
      <path d="M18 40c-1-4 1-8 4-8l6 4" fill="#8a5634" />
      <rect x="80" y="62" width="8" height="6" rx="2" fill="#8a5634" />
    </g>
  ),
  library: () => (
    <g>
      <ellipse cx="50" cy="86" rx="40" ry="5" fill={P.mist} />
      <rect x="14" y="30" width="14" height="54" rx="3" fill={P.poppy} />
      <rect x="30" y="22" width="12" height="62" rx="3" fill={P.sea} />
      <rect x="44" y="34" width="16" height="50" rx="3" fill={P.green} />
      <rect x="62" y="26" width="12" height="58" rx="3" fill={P.gold} transform="rotate(12 68 84)" />
      <path d="M14 40h14M30 32h12M44 44h16" stroke="#fff" strokeWidth="3" opacity="0.7" />
    </g>
  ),  n1: () => <NumberPic n={1} />,
  n2: () => <NumberPic n={2} />,
  n3: () => <NumberPic n={3} />,
  n4: () => <NumberPic n={4} />,
  n5: () => <NumberPic n={5} />,
  n6: () => <NumberPic n={6} />,
  n7: () => <NumberPic n={7} />,
  n8: () => <NumberPic n={8} />,
  n9: () => <NumberPic n={9} />,
  n10: () => <NumberPic n={10} />,
};

// Illustrated versions (src/assets/pics/<id>.webp) win over the SVG drawings when present.
const ART = import.meta.glob('../assets/pics/*.webp', { eager: true, import: 'default' }) as Record<string, string>;

export function Pic({ id, size = 80 }: { id: PicId; size?: number }) {
  const art = ART[`../assets/pics/${id}.webp`];
  if (art)
    return <img src={art} alt="" aria-hidden draggable={false} width={size} height={size} style={{ display: 'block', width: size, height: size, objectFit: 'contain', pointerEvents: 'none' }} />;
  const Comp = PICS[id];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
      <Comp />
    </svg>
  );
}
