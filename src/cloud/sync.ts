/**
 * Cloud save: pure decisions (no network), so they can be tested.
 *
 * The whole persisted game state is one JSON row per user (`progress`). Conflicts are resolved by "newest wins":
 * each side carries the time of its last meaningful change. Details:
 * - First link of this device to an account: an empty side always loses (a fresh phone never wipes the cloud,
 *   and fresh cloud never wipes a guest's progress). Both have progress → newest wins; a save from before sync
 *   existed has no change time, so then the one with more XP wins.
 * - Already linked: if the cloud changed since we last saw it, download, unless we also changed → newest wins.
 *   Otherwise upload when we have unsynced changes.
 * - Device settings (notification permission state) stay with the device.
 */
export interface SaveLike {
  xpTotal?: number;
  lessons?: Record<string, unknown>;
  [k: string]: unknown;
}

export interface RemoteSave {
  data: SaveLike;
  /** ms since epoch */
  updatedAt: number;
}

export interface SyncMeta {
  /** The account this device last synced with (null: never). */
  linkedTo: string | null;
  /** updated_at of the cloud row as of our last sync (ms). */
  lastRemoteAt: number;
  /** When this device's save last changed meaningfully (ms; 0 = unknown, an old save). */
  localUpdatedAt: number;
  /** Changed since the last sync. */
  dirty: boolean;
}

export type SyncAction = 'upload' | 'download' | 'none';

/** Keys that change without the learner doing anything (opening the app, hearts refilling): not a "change". */
export const VOLATILE_KEYS = ['lastOpen', 'hearts', 'heartsUpdatedAt'];
/** Keys that belong to this device, never overwritten by a download. */
export const DEVICE_KEYS = ['notifications', 'notifyPrimed'];

export function hasProgress(s: SaveLike | null | undefined): boolean {
  if (!s) return false;
  return (Number(s.xpTotal) || 0) > 0 || Object.keys(s.lessons ?? {}).length > 0;
}

/** A stable string of everything meaningful in a save (volatile keys left out). */
export function fingerprint(s: SaveLike): string {
  const keys = Object.keys(s)
    .filter((k) => !VOLATILE_KEYS.includes(k))
    .sort();
  return JSON.stringify(keys.map((k) => [k, s[k]]));
}

export function decideSync(local: SaveLike, meta: SyncMeta, userId: string, remote: RemoteSave | null): SyncAction {
  if (!remote) return 'upload';
  if (meta.linkedTo !== userId) {
    const mine = hasProgress(local);
    const theirs = hasProgress(remote.data);
    if (!mine) return 'download';
    if (!theirs) return 'upload';
    if (!meta.localUpdatedAt) return (Number(local.xpTotal) || 0) > (Number(remote.data.xpTotal) || 0) ? 'upload' : 'download';
    return meta.localUpdatedAt > remote.updatedAt ? 'upload' : 'download';
  }
  if (remote.updatedAt > meta.lastRemoteAt) {
    if (meta.dirty && meta.localUpdatedAt > remote.updatedAt) return 'upload';
    return 'download';
  }
  return meta.dirty ? 'upload' : 'none';
}

/** The save to load after a download: the cloud's, with this device's own settings kept. */
export function mergeDownload(local: SaveLike, remote: SaveLike): SaveLike {
  const out: SaveLike = { ...remote };
  for (const k of DEVICE_KEYS) if (k in local) out[k] = local[k];
  return out;
}

/**
 * The meta after a successful upload / download. `sentAt` is the change time of the save that was sent: if the learner
 * finished something while the upload was on its way, that part isn't in the cloud yet, so the save stays dirty.
 */
export function afterUpload(meta: SyncMeta, userId: string, writtenAt: number, sentAt = meta.localUpdatedAt): SyncMeta {
  return { ...meta, linkedTo: userId, lastRemoteAt: writtenAt, localUpdatedAt: Math.max(meta.localUpdatedAt, writtenAt), dirty: meta.localUpdatedAt > sentAt };
}
export function afterDownload(meta: SyncMeta, userId: string, remote: RemoteSave): SyncMeta {
  return { ...meta, linkedTo: userId, lastRemoteAt: remote.updatedAt, localUpdatedAt: remote.updatedAt, dirty: false };
}

/** The upload timestamp: our change time, but never older than the cloud row we are replacing (clock skew). */
export function uploadTime(meta: SyncMeta, remote: RemoteSave | null, now: number): number {
  const base = meta.localUpdatedAt || now;
  return remote && remote.updatedAt >= base ? remote.updatedAt + 1 : base;
}
