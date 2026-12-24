/**
 * Accounts, cloud save and the league board (Supabase). Guest-first: nothing here is needed to play, every call
 * fails soft (offline, tables not created yet, Supabase down) and the app carries on locally.
 *
 * - Sign-in: email → 6-digit code (`signInWithOtp` + `verifyOtp`), magic link as a convenience.
 * - Cloud save: the whole persisted game state in `progress`; see `sync.ts` for the rules.
 *   Pushed (debounced) after changes such as a finished lesson, and right away when the app is hidden;
 *   pulled on start, when the app comes back to the front, and when the device comes back online.
 * - League: this week's XP in `weekly_xp`; the board is everyone's row for the ISO week, with nicknames.
 *   Emails never leave Supabase Auth: no query here selects one.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { saveData, useGame, type SaveData } from '../store/game';
import { addDays, parseDay, weekId } from '../lib/date';
import { userWeekXp, weekKey, type BoardRow } from '../lib/league';
import { getClient, isMissingSchema, mayBeSignedIn } from './client';
import { afterDownload, afterUpload, decideSync, fingerprint, hasProgress, mergeDownload, uploadTime, type RemoteSave, type SyncMeta } from './sync';
import { validateNickname } from './nickname';

export interface CachedBoard {
  week: string;
  rows: BoardRow[];
  at: number;
}

export type CloudStatus = 'idle' | 'syncing' | 'offline' | 'not-ready' | 'error';

interface AccountState {
  userId: string | null;
  nickname: string | null;
  meta: SyncMeta;
  /** The "Save your progress" sheet after the first lesson was shown once. */
  inviteSeen: boolean;
  /** The last board fetched for the current week (kept for offline viewing and the after-lesson nudge). */
  board: CachedBoard | null;
  // not persisted
  status: CloudStatus;
  /** The auth session check finished (false only during start-up for someone who may be signed in). */
  ready: boolean;
}

const emptyMeta = (): SyncMeta => ({ linkedTo: null, lastRemoteAt: 0, localUpdatedAt: 0, dirty: false });

export const useAccount = create<AccountState>()(
  persist(
    (): AccountState => ({
      userId: null as string | null,
      nickname: null as string | null,
      meta: emptyMeta(),
      inviteSeen: false as boolean,
      board: null as CachedBoard | null,
      status: 'idle' as CloudStatus,
      ready: !mayBeSignedIn(),
    }),
    {
      name: 'slovingo-account-v1',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ userId, nickname, meta, inviteSeen, board }) => ({ userId, nickname, meta, inviteSeen, board }),
    },
  ),
);

export const isSignedIn = (a: Pick<AccountState, 'userId'> = useAccount.getState()) => !!a.userId;
/** Signed in with a nickname: on the league board. */
export const inLeague = (a: Pick<AccountState, 'userId' | 'nickname'> = useAccount.getState()) => !!a.userId && !!a.nickname;

const setMeta = (m: Partial<SyncMeta>) => useAccount.setState((s) => ({ meta: { ...s.meta, ...m } }));

type PgError = { code?: string; message?: string; status?: number } | null;
/** Turn a Supabase error into our status. */
function failed(err: PgError | unknown): CloudStatus {
  const e = err as PgError;
  const status: CloudStatus = isMissingSchema(e) ? 'not-ready' : typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : /fetch|network|load failed/i.test(e?.message ?? String(err)) ? 'offline' : 'error';
  useAccount.setState({ status });
  return status;
}

/* ───────────── change tracking ───────────── */

let lastPrint = '';
let applying = false;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let tracking = false;

/** Marks the save dirty whenever something meaningful changes (guests too: the time decides first-link conflicts). */
export function startTracking() {
  if (tracking) return;
  tracking = true;
  lastPrint = fingerprint(saveData(useGame.getState()));
  let check: ReturnType<typeof setTimeout> | null = null;
  useGame.subscribe(() => {
    if (applying || check) return;
    check = setTimeout(() => {
      check = null;
      noteChange();
    }, 400);
  });
}

/** If the save changed since the last look, stamp it and plan an upload. */
function noteChange() {
  if (applying || !tracking) return;
  const p = fingerprint(saveData(useGame.getState()));
  if (p === lastPrint) return;
  lastPrint = p;
  setMeta({ dirty: true, localUpdatedAt: Date.now() });
  if (isSignedIn()) schedulePush();
}

/**
 * The app was opened (or came back to the front): settle the streak for the days since. That is the calendar talking,
 * not the learner, so it must not count as a change: otherwise a phone that was off for a few days looks "newer"
 * than the cloud and overwrites everything learned on another device.
 */
export function openDay() {
  noteChange();
  applying = true;
  try {
    return useGame.getState().hydrateDay();
  } finally {
    lastPrint = fingerprint(saveData(useGame.getState()));
    applying = false;
  }
}

export function schedulePush(delay = 3000) {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void syncNow();
  }, delay);
}

/** Push now (the app is being hidden): pending changes and this week's XP. */
export function flush() {
  if (pushTimer) {
    clearTimeout(pushTimer);
    pushTimer = null;
  }
  if (isSignedIn() && useAccount.getState().meta.dirty) void syncNow();
}

function applyDownload(data: SaveData) {
  applying = true;
  try {
    const merged = mergeDownload(saveData(useGame.getState()), data as never) as Partial<SaveData>;
    useGame.getState().loadSave(merged);
    useGame.getState().hydrateDay();
    lastPrint = fingerprint(saveData(useGame.getState()));
  } finally {
    applying = false;
  }
}

/* ───────────── sync ───────────── */

let syncing: Promise<CloudStatus> | null = null;

/** Pull or push the save as `decideSync` says, then push this week's XP. Never throws. */
export function syncNow(): Promise<CloudStatus> {
  syncing ??= doSync().finally(() => (syncing = null));
  return syncing;
}

async function doSync(): Promise<CloudStatus> {
  const uid = useAccount.getState().userId;
  if (!uid) return 'idle';
  useAccount.setState({ status: 'syncing' });
  try {
    const sb = await getClient();
    const { data: row, error } = await sb.from('progress').select('data, updated_at').eq('user_id', uid).maybeSingle();
    if (error) return failed(error);
    const remote: RemoteSave | null = row ? { data: row.data, updatedAt: Date.parse(row.updated_at) || 0 } : null;
    noteChange(); // something finished in the last moment counts too
    const meta = useAccount.getState().meta;
    const local = saveData(useGame.getState());
    const action = decideSync(local as never, meta, uid, remote);
    if (action === 'download' && remote) {
      applyDownload(remote.data as SaveData);
      useAccount.setState({ meta: afterDownload(useAccount.getState().meta, uid, remote) });
    } else if (action === 'upload') {
      const at = uploadTime(meta, remote, Date.now());
      const { error: upErr } = await sb.from('progress').upsert({ user_id: uid, data: local, version: 1, updated_at: new Date(at).toISOString() });
      if (upErr) return failed(upErr);
      useAccount.setState({ meta: afterUpload(useAccount.getState().meta, uid, at, meta.localUpdatedAt) });
      if (useAccount.getState().meta.dirty) schedulePush();
    }
    await pushWeekly();
    useAccount.setState({ status: 'idle' });
    return 'idle';
  } catch (e) {
    return failed(e);
  }
}

/** Upserts this week's XP (only with a nickname: the board joins on profiles). */
export async function pushWeekly(now = new Date()): Promise<void> {
  const { userId, nickname } = useAccount.getState();
  if (!userId || !nickname) return;
  const xp = userWeekXp(useGame.getState().xpByDay, now);
  if (xp <= 0) return;
  const sb = await getClient();
  const { error } = await sb.from('weekly_xp').upsert({ user_id: userId, week: weekId(now), xp: Math.min(100000, Math.round(xp)), updated_at: new Date().toISOString() });
  if (error) failed(error);
}

/* ───────────── league board ───────────── */

interface BoardDbRow {
  user_id: string;
  xp: number;
  week?: string;
  profiles: { nickname: string } | { nickname: string }[] | null;
}

function toRows(data: BoardDbRow[]): BoardRow[] {
  return data
    .map((r) => {
      const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      return { userId: r.user_id, nickname: p?.nickname ?? '', xp: Number(r.xp) || 0 };
    })
    .filter((r) => r.nickname);
}

/** This week's board (everyone with XP this ISO week). Keeps the last good one in the store. */
export async function fetchBoard(now = new Date()): Promise<CachedBoard | null> {
  const week = weekId(now);
  try {
    const sb = await getClient();
    const { data, error } = await sb.from('weekly_xp').select('user_id, xp, profiles(nickname)').eq('week', week).order('xp', { ascending: false }).limit(100);
    if (error) {
      failed(error);
      return null;
    }
    const board = { week, rows: toRows((data ?? []) as BoardDbRow[]), at: Date.now() };
    useAccount.setState({ board, status: useAccount.getState().status === 'syncing' ? 'syncing' : 'idle' });
    return board;
  } catch (e) {
    failed(e);
    return null;
  }
}

/** The cached board if it is this week's. */
export function currentBoard(now = new Date()): BoardRow[] | null {
  const b = useAccount.getState().board;
  return b && b.week === weekId(now) ? b.rows : null;
}

/** Settles finished league weeks against their real boards (at most the last 8 weeks are fetched). */
export async function settleWeeks(now = new Date()): Promise<void> {
  const { userId, nickname } = useAccount.getState();
  const g = useGame.getState();
  if (!userId || !nickname) return;
  const current = weekKey(now);
  const last = g.lastLeagueWeek;
  if (last && last >= current) return;
  // first time: just start this week (settleLeague does that without boards)
  const mondays: string[] = [];
  if (last) for (let w = last; w < current && mondays.length < 60; w = addDays(w, 7)) mondays.push(w);
  const recent = mondays.slice(-8);
  const iso = Object.fromEntries(recent.map((m) => [weekId(parseDay(m)), m]));
  let boards: Record<string, BoardRow[]> = {};
  if (recent.length) {
    try {
      const sb = await getClient();
      const { data, error } = await sb.from('weekly_xp').select('user_id, xp, week, profiles(nickname)').in('week', Object.keys(iso)).limit(1000);
      if (error) return void failed(error);
      boards = {};
      for (const r of (data ?? []) as BoardDbRow[]) {
        const monday = iso[r.week ?? ''];
        if (monday) (boards[monday] ??= []).push(...toRows([r]));
      }
    } catch (e) {
      return void failed(e);
    }
  }
  useGame.getState().settleLeagueWeek((w) => boards[w] ?? (recent.includes(w) ? [] : null), { id: userId, name: nickname });
}

/* ───────────── sign-in ───────────── */

export type SendResult = 'sent' | 'invalid' | 'rate-limited' | 'offline' | 'error';

export function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function redirectUrl() {
  return window.location.origin + window.location.pathname;
}

export async function sendCode(email: string): Promise<SendResult> {
  if (!validEmail(email)) return 'invalid';
  try {
    const sb = await getClient();
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectUrl(), shouldCreateUser: true } });
    if (!error) return 'sent';
    if ((error as { status?: number }).status === 429 || /rate|too many/i.test(error.message)) return 'rate-limited';
    return /fetch|network/i.test(error.message) ? 'offline' : 'error';
  } catch {
    return 'offline';
  }
}

export type VerifyResult = { ok: true; needsNickname: boolean } | { ok: false; reason: 'wrong' | 'expired' | 'offline' | 'error' };

export async function verifyCode(email: string, code: string): Promise<VerifyResult> {
  try {
    const sb = await getClient();
    const { data, error } = await sb.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    if (error || !data.user) {
      const msg = error?.message ?? '';
      return { ok: false, reason: /expired/i.test(msg) && !/invalid/i.test(msg) ? 'expired' : /fetch|network/i.test(msg) ? 'offline' : error ? 'wrong' : 'error' };
    }
    const needsNickname = await signedIn(data.user.id);
    return { ok: true, needsNickname };
  } catch {
    return { ok: false, reason: 'offline' };
  }
}

/** After any sign-in (code or link): load the nickname, then sync. Returns true when a nickname is still needed. */
async function signedIn(uid: string): Promise<boolean> {
  const prev = useAccount.getState();
  if (prev.userId !== uid) useAccount.setState({ userId: uid, nickname: null, board: null });
  useAccount.setState({ ready: true });
  const nick = await loadNickname(uid);
  await syncNow();
  void settleWeeks();
  return !nick;
}

async function loadNickname(uid: string): Promise<string | null> {
  try {
    const sb = await getClient();
    const { data, error } = await sb.from('profiles').select('nickname').eq('id', uid).maybeSingle();
    if (error) {
      failed(error);
      return useAccount.getState().nickname;
    }
    const nick = data?.nickname ?? null;
    useAccount.setState({ nickname: nick });
    return nick;
  } catch (e) {
    failed(e);
    return useAccount.getState().nickname;
  }
}

export type ClaimResult = { ok: true } | { ok: false; reason: string };

/** Picks (or changes) the league nickname. */
export async function claimNickname(raw: string): Promise<ClaimResult> {
  const check = validateNickname(raw);
  if (!check.ok) return check;
  const uid = useAccount.getState().userId;
  if (!uid) return { ok: false, reason: 'Please sign in again.' };
  try {
    const sb = await getClient();
    const { error } = await sb.from('profiles').upsert({ id: uid, nickname: check.value });
    if (error) {
      if (error.code === '23505') return { ok: false, reason: `“${check.value}” is taken. Try another one.` };
      if (error.code === '23514') return { ok: false, reason: 'Use letters A–Z, numbers, and _ . - only.' };
      const st = failed(error);
      return { ok: false, reason: st === 'not-ready' ? 'The league isn’t open yet. Your progress is still saved.' : st === 'offline' ? 'You’re offline. Try again when you’re connected.' : 'Something went wrong. Try again.' };
    }
    useAccount.setState({ nickname: check.value });
    await pushWeekly();
    void fetchBoard();
    return { ok: true };
  } catch {
    return { ok: false, reason: 'You’re offline. Try again when you’re connected.' };
  }
}

/* ───────────── sign-out / delete ───────────── */

function forgetAccount() {
  useAccount.setState({ userId: null, nickname: null, meta: emptyMeta(), board: null, status: 'idle', ready: true });
}

/**
 * Signs out. The last changes are pushed first; if that fails (offline) and `force` isn't set, nothing happens and
 * 'unsynced' comes back so the UI can warn. Signing out clears this device's progress (it lives in the account).
 */
export async function signOut(force = false): Promise<'ok' | 'unsynced'> {
  if (useAccount.getState().meta.dirty) {
    const st = await syncNow();
    if (st !== 'idle' && !force) return 'unsynced';
  }
  try {
    const sb = await getClient();
    await sb.auth.signOut({ scope: 'local' });
  } catch {
    /* the local session is dropped below anyway */
  }
  try {
    localStorage.removeItem('slovingo-auth');
  } catch {
    /* ignore */
  }
  forgetAccount();
  applying = true;
  useGame.getState().resetAll();
  lastPrint = fingerprint(saveData(useGame.getState()));
  applying = false;
  return 'ok';
}

/** Deletes the account and everything in the cloud. Progress on this device stays (as a guest). */
export async function deleteAccount(): Promise<'ok' | 'offline' | 'error'> {
  try {
    const sb = await getClient();
    const { error } = await sb.rpc('delete_my_account');
    if (error) return failed(error) === 'offline' ? 'offline' : 'error';
    try {
      await sb.auth.signOut({ scope: 'local' });
    } catch {
      /* ignore */
    }
    try {
      localStorage.removeItem('slovingo-auth');
    } catch {
      /* ignore */
    }
    forgetAccount();
    setMeta({ localUpdatedAt: Date.now() });
    return 'ok';
  } catch {
    return 'offline';
  }
}

/* ───────────── start-up ───────────── */

let started = false;

/** Called once from App: change tracking, then (only if a session may exist) the session check and a sync. */
export function initCloud() {
  if (started) return;
  started = true;
  startTracking();
  if (!mayBeSignedIn()) {
    // a stale account record without a session (storage cleared by the browser): back to guest
    if (useAccount.getState().userId) forgetAccount();
    useAccount.setState({ ready: true });
    return;
  }
  void (async () => {
    try {
      const sb = await getClient();
      sb.auth.onAuthStateChange((event, session) => {
        // magic link landing, or a session restored in another tab
        if (event === 'SIGNED_IN' && session?.user && session.user.id !== useAccount.getState().userId) setTimeout(() => void signedIn(session.user.id), 0);
      });
      const { data } = await sb.auth.getSession();
      const uid = data.session?.user.id ?? null;
      if (!uid) {
        if (useAccount.getState().userId) forgetAccount();
        useAccount.setState({ ready: true });
        return;
      }
      await signedIn(uid);
      void fetchBoard();
    } catch {
      // offline at start: keep the remembered account, try again when back online
      useAccount.setState({ ready: true, status: 'offline' });
    }
  })();
}

/** App visibility / connectivity hooks. */
export function onAppHidden() {
  flush();
}
export function onAppVisible() {
  if (isSignedIn()) void syncNow().then(() => settleWeeks());
}
export function onOnline() {
  if (isSignedIn()) void syncNow().then(() => settleWeeks());
}

/** Signed out with nothing on this device: the welcome screen. */
export function needsWelcome(): boolean {
  return !isSignedIn() && !hasProgress(saveData(useGame.getState()) as never);
}
