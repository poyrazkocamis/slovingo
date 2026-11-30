/** Render targets for the app icon and iOS splash (captured by scripts/brand.mjs). Dev-only routes. */
import { Zlatko } from '../characters/Zlatko';

/** App icon: Zlatko's face fills a solid tile (horns at the top, cropped at the chest), readable at any size. */
export function IconArt() {
  return (
    <div id="brand" style={{ width: 512, height: 512, background: '#12b3ae', position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: -78, top: 14 }}>
        <Zlatko state="idle" size={668} cosmetic={null} />
      </div>
    </div>
  );
}

export function SplashArt() {
  return (
    <div id="brand" style={{ width: 375, height: 812, background: '#12b3ae', position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <svg width="375" height="812" viewBox="0 0 375 812" style={{ position: 'absolute', inset: 0 }}>
        <path d="M0 700 L90 630 L150 665 L250 600 L375 690 V812 H0Z" fill="#0a8783" />
        <path d="M250 600 L276 622 L262 626 L250 616 L238 630 L224 624Z" fill="#fff" />
        <path d="M0 720 C100 700 250 740 375 712 V812 H0Z" fill="#06615e" />
      </svg>
      <div style={{ position: 'relative', marginTop: -60 }}>
        <Zlatko state="happy" size={220} cosmetic="scarf-poppy" />
      </div>
      <div style={{ position: 'relative', fontFamily: "'Fredoka'", fontWeight: 800, fontSize: 52, color: '#fff', letterSpacing: '-0.01em', marginTop: 4 }}>slovingo</div>
      <div style={{ position: 'relative', fontFamily: "'Nunito'", fontWeight: 800, fontSize: 17, color: '#c6f1ee' }}>Slovenian with Zlatko</div>
    </div>
  );
}
