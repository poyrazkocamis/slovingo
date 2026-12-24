import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';

/** Short commit id of this build: bug reports say which version the phone was running. */
const build = (() => {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return 'dev';
  }
})();

export default defineConfig({
  // GitHub Pages serves the app from /<repo>/; the deploy workflow sets BASE_PATH
  base: process.env.BASE_PATH ?? '/',
  define: { 'import.meta.env.VITE_BUILD': JSON.stringify(build) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Slovingo',
        short_name: 'Slovingo',
        description: 'Learn Slovenian with Zlatko the golden-horned chamois.',
        theme_color: '#12B3AE',
        background_color: '#F4FAF9',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Voice clips (~1200 files, 19 MB) are NOT precached: an update had to download all of them before it
        // could take over, so iPhones stayed on the old app. They are cached the first time each one plays.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,ttf}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/audio/') && url.pathname.endsWith('.mp3'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'voice-clips',
              expiration: { maxEntries: 2000 },
              // <audio> asks for byte ranges: cache the full file and answer ranges from it
              rangeRequests: true,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
        // Only Latin glyph sets are needed (č, š, ž live in latin-ext).
        globIgnores: ['**/*cyrillic*', '**/*greek*', '**/*vietnamese*'],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // some tests build every lesson many times over; slow CI machines need more than the default 5 s
    testTimeout: 30_000,
  },
});
