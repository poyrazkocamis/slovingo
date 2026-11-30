/** Hearts are "light": 5 max, one comes back every 15 minutes, full refill each new day. */
export const MAX_HEARTS = 5;
export const REFILL_MS = 15 * 60 * 1000;

export interface HeartState {
  hearts: number;
  updatedAt: number; // ms timestamp of last change
}

export function currentHearts(h: HeartState, now: number): HeartState {
  if (h.hearts >= MAX_HEARTS) return { hearts: MAX_HEARTS, updatedAt: now };
  const newDay = new Date(h.updatedAt).toDateString() !== new Date(now).toDateString();
  if (newDay) return { hearts: MAX_HEARTS, updatedAt: now };
  const gained = Math.floor((now - h.updatedAt) / REFILL_MS);
  if (gained <= 0) return h;
  const hearts = Math.min(MAX_HEARTS, h.hearts + gained);
  return { hearts, updatedAt: hearts >= MAX_HEARTS ? now : h.updatedAt + gained * REFILL_MS };
}

export function msUntilNextHeart(h: HeartState, now: number): number | null {
  if (h.hearts >= MAX_HEARTS) return null;
  return Math.max(0, REFILL_MS - ((now - h.updatedAt) % REFILL_MS));
}

export function loseHeart(h: HeartState, now: number): HeartState {
  const cur = currentHearts(h, now);
  return { hearts: Math.max(0, cur.hearts - 1), updatedAt: cur.hearts >= MAX_HEARTS ? now : cur.updatedAt };
}

export function gainHearts(h: HeartState, n: number, now: number): HeartState {
  const cur = currentHearts(h, now);
  return { hearts: Math.min(MAX_HEARTS, cur.hearts + n), updatedAt: cur.updatedAt };
}
