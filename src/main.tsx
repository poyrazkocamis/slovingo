// Fonts (self-hosted for offline): Fredoka (headings, buttons) + Nunito (text). Latin + Latin-ext, plus the č Fredoka lacks.
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import '@fontsource/nunito/latin-500.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-900.css';
import '@fontsource/fredoka/latin-ext-600.css';
import '@fontsource/fredoka/latin-ext-700.css';
import '@fontsource/nunito/latin-ext-500.css';
import '@fontsource/nunito/latin-ext-600.css';
import '@fontsource/nunito/latin-ext-700.css';
import '@fontsource/nunito/latin-ext-800.css';
import '@fontsource/nunito/latin-ext-900.css';
import './styles/fonts.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import App from './App';
import { registerSW } from 'virtual:pwa-register';
import { warmClipCache } from './lib/clipCache';
import { inSession } from './lib/router';
import { MotionConfig } from 'motion/react';

/**
 * New version: it takes over in the background, then the page has to reload. Never in the middle of a lesson, a story
 * or a sign-in: it waits until the learner is back on a tab. An installed iPhone app is resumed rather than reopened,
 * so it also looks for updates when it comes to the front (at most hourly).
 */
let updateReady = false;
const reloadIfFree = () => updateReady && !inSession() && window.location.reload();
registerSW({
  immediate: true,
  onNeedReload() {
    updateReady = true;
    reloadIfFree();
  },
  onRegisteredSW(_url, reg) {
    let last = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 3_600_000) return;
      last = Date.now();
      reg?.update().catch(() => {});
    });
  },
});
window.addEventListener('hashchange', () => setTimeout(reloadIfFree, 0));

// voice clips for offline use, filled in the background (see lib/clipCache.ts)
if (import.meta.env.PROD) window.addEventListener('load', () => setTimeout(() => void warmClipCache(), 8000));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
);
