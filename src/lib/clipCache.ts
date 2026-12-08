/**
 * Offline voice clips without blocking app updates.
 * The service worker no longer precaches the ~1200 clips (an update had to download all of them before it
 * could take over, so iPhones kept running the old app). Instead, once the app is open and online, this fills
 * the service worker's `voice-clips` cache in the background with whole files (no Range header, so they are
 * stored), a few at a time. The worker then answers <audio> range requests from that cache.
 */
import manifest from '../content/audio.json';

export const CLIP_CACHE = 'voice-clips';

export async function warmClipCache(concurrency = 4) {
  if (typeof window === 'undefined' || !('caches' in window) || !navigator.onLine) return;
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const base = `${import.meta.env.BASE_URL}audio/`;
  const files = [...new Set(Object.values(manifest as Record<string, string>))];
  if (!files.length) return;
  try {
    const cache = await caches.open(CLIP_CACHE);
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname.split('/').pop()));
    const todo = files.filter((f) => !have.has(f));
    let i = 0;
    await Promise.all(
      Array.from({ length: concurrency }, async () => {
        while (i < todo.length && navigator.onLine) {
          const url = new URL(base + todo[i++], location.href).href;
          await cache.add(url).catch(() => {});
        }
      }),
    );
  } catch {
    /* storage full or unavailable: clips still play online */
  }
}
