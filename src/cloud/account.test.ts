import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Account from './account';
import type { useGame as UseGame } from '../store/game';

// in-memory localStorage + window for the node environment
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: () => null,
  length: 0,
};
(globalThis as unknown as { window: unknown }).window = { location: { hash: '', origin: 'http://localhost:5173', pathname: '/' } };

/**
 * A tiny fake of the Supabase client: tables are arrays, queries support the chains account.ts uses
 * (select/eq/in/order/limit/maybeSingle, upsert, rpc). `fail` makes the next calls return an error.
 */
type Row = Record<string, unknown>;
function fakeSupabase() {
  const db: Record<string, Row[]> = { profiles: [], progress: [], weekly_xp: [] };
  const keys: Record<string, string[]> = { profiles: ['id'], progress: ['user_id'], weekly_xp: ['user_id', 'week'] };
  const state = { fail: null as null | { code?: string; message: string }, user: 'u1', calls: [] as string[] };
  const query = (table: string) => {
    let rows = [...(db[table] ?? [])];
    const q = {
      select: (cols: string) => {
        state.calls.push(`select ${table} ${cols}`);
        if (/profiles\(nickname\)/.test(cols)) rows = rows.map((r) => ({ ...r, profiles: db.profiles.find((p) => p.id === r.user_id) ?? null }));
        return q;
      },
      eq: (k: string, v: unknown) => ((rows = rows.filter((r) => r[k] === v)), q),
      in: (k: string, v: unknown[]) => ((rows = rows.filter((r) => v.includes(r[k]))), q),
      order: (k: string, o: { ascending: boolean }) => ((rows = rows.sort((a, b) => (o.ascending ? 1 : -1) * ((a[k] as number) - (b[k] as number)))), q),
      limit: () => q,
      maybeSingle: async () => (state.fail ? { data: null, error: state.fail } : { data: rows[0] ?? null, error: null }),
      then: (res: (v: unknown) => void) => res(state.fail ? { data: null, error: state.fail } : { data: rows, error: null }),
      upsert: async (row: Row) => {
        state.calls.push(`upsert ${table}`);
        if (state.fail) return { error: state.fail };
        if (table === 'profiles' && db.profiles.some((p) => p.id !== row.id && String(p.nickname).toLowerCase() === String(row.nickname).toLowerCase())) return { error: { code: '23505', message: 'duplicate key' } };
        const same = (r: Row) => keys[table].every((k) => r[k] === row[k]);
        db[table] = [...db[table].filter((r) => !same(r)), { ...db[table].find(same), ...row }];
        return { error: null };
      },
    };
    return q;
  };
  const client = {
    from: query,
    rpc: async (fn: string) => {
      state.calls.push(`rpc ${fn}`);
      if (state.fail) return { error: state.fail };
      for (const t of Object.keys(db)) db[t] = db[t].filter((r) => r.user_id !== state.user && r.id !== state.user);
      return { error: null };
    },
    auth: {
      signInWithOtp: vi.fn(async () => (state.fail ? { error: state.fail } : { error: null })),
      verifyOtp: vi.fn(async ({ token }: { token: string }) => (token === '123456' ? { data: { user: { id: state.user } }, error: null } : { data: { user: null }, error: { message: 'Token has expired or is invalid' } })),
      signOut: vi.fn(async () => ({ error: null })),
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  };
  return { client, db, state };
}

let A: typeof Account;
let useGame: typeof UseGame;
let setClient: (c: unknown) => void;
let fake: ReturnType<typeof fakeSupabase>;

beforeAll(async () => {
  useGame = (await import('../store/game')).useGame;
  A = await import('./account');
  setClient = (await import('./client')).setClientForTests;
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 2, 18)); // Wed of 2026-W49
  useGame.getState().resetAll();
  A.useAccount.setState({ userId: null, nickname: null, meta: { linkedTo: null, lastRemoteAt: 0, localUpdatedAt: 0, dirty: false }, board: null, status: 'idle', inviteSeen: false });
  fake = fakeSupabase();
  setClient(fake.client);
});
afterEach(() => vi.useRealTimers());

const play = (xp: number) => useGame.setState({ onboarded: true, xpTotal: xp, xpByDay: { '2026-12-02': xp }, lessons: { u1l1: { completions: 1, bestAccuracy: 1, perfect: true, lastAt: '' } } });

describe('sign-in with the emailed code', () => {
  it('rejects a bad email without calling Supabase', async () => {
    expect(await A.sendCode('not-an-email')).toBe('invalid');
    expect(fake.client.auth.signInWithOtp).not.toHaveBeenCalled();
  });
  it('sends the code with a redirect back to the app', async () => {
    expect(await A.sendCode(' ana@example.com ')).toBe('sent');
    expect(fake.client.auth.signInWithOtp).toHaveBeenCalledWith({ email: 'ana@example.com', options: { emailRedirectTo: 'http://localhost:5173/', shouldCreateUser: true } });
  });
  it('a wrong code fails, the right one signs in and asks for a nickname', async () => {
    expect(await A.verifyCode('ana@example.com', '000000')).toEqual({ ok: false, reason: 'wrong' }); // Supabase says "expired or is invalid" for both
    const r = await A.verifyCode('ana@example.com', '123456');
    expect(r).toEqual({ ok: true, needsNickname: true });
    expect(A.useAccount.getState().userId).toBe('u1');
  });
  it('a guest’s progress is uploaded on first sign-in', async () => {
    play(120);
    await A.verifyCode('ana@example.com', '123456');
    expect(fake.db.progress).toHaveLength(1);
    expect((fake.db.progress[0].data as { xpTotal: number }).xpTotal).toBe(120);
    expect(A.useAccount.getState().meta).toMatchObject({ linkedTo: 'u1', dirty: false });
  });
  it('a new phone downloads the account’s progress (and keeps its own notification setting)', async () => {
    fake.db.progress.push({ user_id: 'u1', data: { onboarded: true, xpTotal: 900, name: 'Ana', notifications: true, lessons: { u1l1: {} } }, updated_at: new Date(2026, 11, 1).toISOString() });
    fake.db.profiles.push({ id: 'u1', nickname: 'Ana_M' });
    const r = await A.verifyCode('ana@example.com', '123456');
    expect(r).toEqual({ ok: true, needsNickname: false });
    const g = useGame.getState();
    expect(g).toMatchObject({ xpTotal: 900, name: 'Ana', onboarded: true, notifications: false });
    // fields the old cloud save didn't have get today's defaults
    expect(g.badges).toEqual([]);
    expect(A.useAccount.getState().nickname).toBe('Ana_M');
  });
});

describe('nicknames', () => {
  beforeEach(() => A.useAccount.setState({ userId: 'u1' }));
  it('validates before calling Supabase', async () => {
    expect(await A.claimNickname('a b')).toMatchObject({ ok: false });
    expect(fake.state.calls.some((c) => c.startsWith('upsert profiles'))).toBe(false);
  });
  it('taken ignoring case', async () => {
    fake.db.profiles.push({ id: 'u2', nickname: 'Luka' });
    expect(await A.claimNickname('LUKA')).toMatchObject({ ok: false, reason: expect.stringContaining('taken') });
    expect(await A.claimNickname('Luka_B')).toEqual({ ok: true });
    expect(A.useAccount.getState().nickname).toBe('Luka_B');
  });
  it('tables missing: a friendly message, still signed in', async () => {
    fake.state.fail = { code: 'PGRST205', message: "Could not find the table 'public.profiles' in the schema cache" };
    expect(await A.claimNickname('Luka_B')).toMatchObject({ ok: false, reason: expect.stringContaining('isn’t open yet') });
    expect(A.useAccount.getState().status).toBe('not-ready');
    expect(A.useAccount.getState().userId).toBe('u1');
  });
});

describe('sync and the league', () => {
  beforeEach(() => {
    A.useAccount.setState({ userId: 'u1', nickname: 'Ana', meta: { linkedTo: 'u1', lastRemoteAt: 1, localUpdatedAt: 1, dirty: true } });
    fake.db.profiles.push({ id: 'u1', nickname: 'Ana' }, { id: 'u2', nickname: 'Luka' }, { id: 'u3', nickname: 'Nika' });
  });

  it('pushes the save and this week’s XP', async () => {
    play(75);
    expect(await A.syncNow()).toBe('idle');
    expect(fake.db.progress[0]).toMatchObject({ user_id: 'u1', version: 1 });
    expect(fake.db.weekly_xp).toEqual([expect.objectContaining({ user_id: 'u1', week: '2026-W49', xp: 75 })]);
  });

  it('a device that was away for days does not overwrite newer progress just by being opened', async () => {
    A.startTracking();
    const cloudAt = new Date(2026, 11, 2, 17).getTime();
    const lessons = { u1l1: { completions: 1, bestAccuracy: 1, perfect: true, lastAt: '' } };
    fake.db.progress.push({ user_id: 'u1', data: { onboarded: true, xpTotal: 500, lessons }, updated_at: new Date(cloudAt).toISOString() });
    useGame.setState({ onboarded: true, xpTotal: 100, lessons, streak: { count: 4, best: 4, lastDay: '2026-11-27', frozenDays: [] } });
    A.openDay(); // settle the test's own setState as "seen"
    useGame.setState({ streak: { count: 4, best: 4, lastDay: '2026-11-27', frozenDays: [] } });
    A.openDay();
    A.useAccount.setState({ meta: { linkedTo: 'u1', lastRemoteAt: cloudAt - 86_400_000, localUpdatedAt: cloudAt - 86_400_000, dirty: false } });
    useGame.setState({ freezes: 9 });
    useGame.getState().hydrateDay();
    A.openDay();
    A.useAccount.setState({ meta: { linkedTo: 'u1', lastRemoteAt: cloudAt - 86_400_000, localUpdatedAt: cloudAt - 86_400_000, dirty: false } });
    A.openDay();
    await A.syncNow();
    expect(useGame.getState().xpTotal).toBe(500);
    expect((fake.db.progress[0].data as { xpTotal: number }).xpTotal).toBe(500);
  });

  it('offline or tables missing: soft failure, still dirty, nothing thrown', async () => {
    play(75);
    fake.state.fail = { message: 'TypeError: Failed to fetch' };
    expect(await A.syncNow()).toBe('offline');
    expect(A.useAccount.getState().meta.dirty).toBe(true);
    fake.state.fail = { code: '42P01', message: 'relation "public.progress" does not exist' };
    expect(await A.syncNow()).toBe('not-ready');
  });

  it('the board has real users only, with nicknames and no emails', async () => {
    fake.db.weekly_xp.push({ user_id: 'u2', week: '2026-W49', xp: 140 }, { user_id: 'u3', week: '2026-W49', xp: 60 }, { user_id: 'u2', week: '2026-W48', xp: 999 });
    const b = await A.fetchBoard();
    expect(b?.rows).toEqual([
      { userId: 'u2', nickname: 'Luka', xp: 140 },
      { userId: 'u3', nickname: 'Nika', xp: 60 },
    ]);
    expect(fake.state.calls.find((c) => c.startsWith('select weekly_xp'))).not.toMatch(/email/);
    expect(A.currentBoard()).toHaveLength(2);
  });

  it('a finished week is settled against its real board', async () => {
    useGame.setState({ leagueTier: 0, lastLeagueWeek: '2026-11-23', xpByDay: { '2026-11-25': 500 } });
    const others = Array.from({ length: 6 }, (_, i) => ({ user_id: `x${i}`, week: '2026-W48', xp: 100 + i }));
    fake.db.profiles.push(...others.map((o) => ({ id: o.user_id, nickname: `P${o.user_id}` })));
    fake.db.weekly_xp.push(...others, { user_id: 'u1', week: '2026-W48', xp: 500 });
    await A.settleWeeks();
    expect(useGame.getState()).toMatchObject({ leagueTier: 1, lastLeagueWeek: '2026-11-30' });
    expect(useGame.getState().leagueResult).toMatchObject({ rank: 1, size: 7, outcome: 'promoted' });
  });

  it('sign out pushes first, then clears this device; delete removes the cloud rows but keeps local progress', async () => {
    play(75);
    expect(await A.signOut()).toBe('ok');
    expect(fake.db.progress).toHaveLength(1);
    expect(A.useAccount.getState().userId).toBeNull();
    expect(useGame.getState().xpTotal).toBe(0);

    A.useAccount.setState({ userId: 'u1', nickname: 'Ana' });
    play(30);
    expect(await A.deleteAccount()).toBe('ok');
    expect(fake.state.calls).toContain('rpc delete_my_account');
    expect(fake.db.progress).toHaveLength(0);
    expect(fake.db.profiles.some((p) => p.id === 'u1')).toBe(false);
    expect(A.useAccount.getState().userId).toBeNull();
    expect(useGame.getState().xpTotal).toBe(30);
  });

  it('sign out while offline with unsynced progress asks first', async () => {
    play(75);
    fake.state.fail = { message: 'Failed to fetch' };
    expect(await A.signOut()).toBe('unsynced');
    expect(A.useAccount.getState().userId).toBe('u1');
    expect(await A.signOut(true)).toBe('ok');
    expect(A.useAccount.getState().userId).toBeNull();
  });
});
