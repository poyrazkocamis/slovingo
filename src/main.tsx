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

registerSW({ immediate: true });

// voice clips for offline use, filled in the background (see lib/clipCache.ts)
if (import.meta.env.PROD) window.addEventListener('load', () => setTimeout(() => void warmClipCache(), 8000));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
