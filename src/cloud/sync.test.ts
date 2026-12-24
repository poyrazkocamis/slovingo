import { describe, expect, it } from 'vitest';
import { afterDownload, afterUpload, decideSync, fingerprint, hasProgress, mergeDownload, uploadTime, type SyncMeta } from './sync';
import { validateNickname, suggestNickname } from './nickname';
import { weekId } from '../lib/date';

const U = 'user-1';
const meta = (m: Partial<SyncMeta> = {}): SyncMeta => ({ linkedTo: U, lastRemoteAt: 1000, localUpdatedAt: 1000, dirty: false, ...m });
const empty = { xpTotal: 0, lessons: {} };
const played = (xp: number) => ({ xpTotal: xp, lessons: { u1l1: { completions: 1 } } });

describe('sync: first link of a device to an account', () => {
  const fresh = meta({ linkedTo: null, lastRemoteAt: 0, localUpdatedAt: 0 });
  it('no cloud save yet: upload', () => {
    expect(decideSync(played(50), fresh, U, null)).toBe('upload');
    expect(decideSync(empty, fresh, U, null)).toBe('upload');
  });
  it('a fresh phone never wipes the cloud', () => {
    expect(decideSync(empty, { ...fresh, localUpdatedAt: 9e12 }, U, { data: played(300), updatedAt: 5 })).toBe('download');
  });
  it('an empty cloud row never wipes a guest’s progress', () => {
    expect(decideSync(played(40), fresh, U, { data: empty, updatedAt: 9e12 })).toBe('upload');
  });
  it('both have progress: newest wins', () => {
    expect(decideSync(played(40), { ...fresh, localUpdatedAt: 2000 }, U, { data: played(300), updatedAt: 1500 })).toBe('upload');
    expect(decideSync(played(40), { ...fresh, localUpdatedAt: 1000 }, U, { data: played(300), updatedAt: 1500 })).toBe('download');
  });
  it('an old save with no change time: more XP wins', () => {
    expect(decideSync(played(400), fresh, U, { data: played(300), updatedAt: 1500 })).toBe('upload');
    expect(decideSync(played(40), fresh, U, { data: played(300), updatedAt: 1500 })).toBe('download');
  });
  it('a device linked to another account counts as a first link', () => {
    expect(decideSync(empty, meta({ linkedTo: 'someone-else' }), U, { data: played(10), updatedAt: 1 })).toBe('download');
  });
});

describe('sync: already linked', () => {
  it('nothing changed anywhere: nothing to do', () => {
    expect(decideSync(played(10), meta(), U, { data: played(10), updatedAt: 1000 })).toBe('none');
  });
  it('local changes only: upload', () => {
    expect(decideSync(played(10), meta({ dirty: true, localUpdatedAt: 2000 }), U, { data: played(5), updatedAt: 1000 })).toBe('upload');
  });
  it('the cloud changed (another device), no local changes: download', () => {
    expect(decideSync(played(10), meta(), U, { data: played(80), updatedAt: 3000 })).toBe('download');
  });
  it('both changed: newest wins', () => {
    expect(decideSync(played(10), meta({ dirty: true, localUpdatedAt: 4000 }), U, { data: played(80), updatedAt: 3000 })).toBe('upload');
    expect(decideSync(played(10), meta({ dirty: true, localUpdatedAt: 2000 }), U, { data: played(80), updatedAt: 3000 })).toBe('download');
  });
  it('the cloud row vanished (deleted elsewhere): upload again', () => {
    expect(decideSync(played(10), meta(), U, null)).toBe('upload');
  });
});

describe('sync: merging and bookkeeping', () => {
  it('a download keeps this device’s notification settings', () => {
    const out = mergeDownload({ notifications: true, notifyPrimed: true, xpTotal: 1 }, { notifications: false, xpTotal: 99, name: 'Ana' });
    expect(out).toEqual({ notifications: true, notifyPrimed: true, xpTotal: 99, name: 'Ana' });
  });
  it('an old cloud save without newer fields still loads (missing keys are filled by the store)', () => {
    const old = { onboarded: true, xpTotal: 50, lessons: {}, streak: { count: 2, best: 2, lastDay: '2026-11-20', frozenDays: [] } };
    expect(mergeDownload({ notifications: false }, old)).toMatchObject({ xpTotal: 50, notifications: false });
  });
  it('opening the app or hearts refilling is not a change', () => {
    const a = { xpTotal: 5, lastOpen: 1, hearts: 3, heartsUpdatedAt: 1, lessons: {} };
    expect(fingerprint(a)).toBe(fingerprint({ ...a, lastOpen: 99, hearts: 5, heartsUpdatedAt: 77 }));
    expect(fingerprint(a)).not.toBe(fingerprint({ ...a, xpTotal: 6 }));
    // key order doesn't matter
    expect(fingerprint({ b: 1, a: 2 })).toBe(fingerprint({ a: 2, b: 1 }));
  });
  it('progress means XP or a lesson record', () => {
    expect(hasProgress(empty)).toBe(false);
    expect(hasProgress(null)).toBe(false);
    expect(hasProgress({ xpTotal: 3 })).toBe(true);
    expect(hasProgress({ xpTotal: 0, lessons: { u1l1: {} } })).toBe(true);
  });
  it('after a sync the meta is clean and linked', () => {
    // finished something while the upload was on its way: still to be sent
    expect(afterUpload(meta({ dirty: true, localUpdatedAt: 700 }), U, 500, 500).dirty).toBe(true);
    expect(afterUpload(meta({ linkedTo: null, dirty: true, localUpdatedAt: 500 }), U, 900)).toEqual({ linkedTo: U, lastRemoteAt: 900, localUpdatedAt: 900, dirty: false });
    expect(afterDownload(meta({ dirty: true }), U, { data: {}, updatedAt: 777 })).toEqual({ linkedTo: U, lastRemoteAt: 777, localUpdatedAt: 777, dirty: false });
  });
  it('an upload is never stamped older than the row it replaces (clock skew)', () => {
    expect(uploadTime(meta({ localUpdatedAt: 100 }), { data: {}, updatedAt: 500 }, 50)).toBe(501);
    expect(uploadTime(meta({ localUpdatedAt: 900 }), { data: {}, updatedAt: 500 }, 50)).toBe(900);
    expect(uploadTime(meta({ localUpdatedAt: 0 }), null, 1234)).toBe(1234);
  });
});

describe('ISO week key (league weeks)', () => {
  it('Monday to Sunday is one week', () => {
    expect(weekId(new Date(2026, 10, 30, 0, 1))).toBe('2026-W49'); // Monday
    expect(weekId(new Date(2026, 11, 6, 23, 59))).toBe('2026-W49'); // Sunday night
    expect(weekId(new Date(2026, 11, 7, 0, 0))).toBe('2026-W50');
  });
  it('year boundaries follow ISO 8601', () => {
    expect(weekId(new Date(2026, 11, 31))).toBe('2026-W53'); // 2026 has 53 weeks (starts on a Thursday)
    expect(weekId(new Date(2027, 0, 3))).toBe('2026-W53'); // Sunday 3 Jan 2027
    expect(weekId(new Date(2027, 0, 4))).toBe('2027-W01');
    expect(weekId(new Date(2024, 11, 30))).toBe('2025-W01'); // Monday 30 Dec 2024
  });
  it('matches the database shape', () => {
    expect(weekId(new Date(2026, 0, 5))).toMatch(/^[0-9]{4}-W[0-9]{2}$/);
  });
});

describe('nickname validation', () => {
  it('accepts simple names, trimmed', () => {
    expect(validateNickname('  Ana_M ')).toEqual({ ok: true, value: 'Ana_M' });
    expect(validateNickname('lu.ka-99')).toMatchObject({ ok: true });
    expect(validateNickname('abc')).toMatchObject({ ok: true });
    expect(validateNickname('a'.repeat(20))).toMatchObject({ ok: true });
  });
  it('rejects length, spaces, symbols, odd starts and reserved names', () => {
    expect(validateNickname('ab')).toMatchObject({ ok: false });
    expect(validateNickname('a'.repeat(21))).toMatchObject({ ok: false });
    expect(validateNickname('Ana Marija')).toMatchObject({ ok: false, reason: expect.stringContaining('spaces') });
    expect(validateNickname('_ana')).toMatchObject({ ok: false });
    expect(validateNickname('Žan')).toMatchObject({ ok: false });
    expect(validateNickname('ana@mail')).toMatchObject({ ok: false });
    expect(validateNickname('Zlatko')).toMatchObject({ ok: false, reason: expect.stringContaining('reserved') });
    expect(validateNickname('ADMIN')).toMatchObject({ ok: false });
  });
  it('the client rule matches the database check', () => {
    const db = /^[A-Za-z0-9][A-Za-z0-9_.-]{2,19}$/; // nickname_shape in supabase/schema.sql
    for (const n of ['abc', 'a-b', 'x.y_z', '9lives', '-no', 'ab', 'a b c', 'Ünal', 'a'.repeat(20), 'a'.repeat(21)]) {
      const ok = validateNickname(n).ok && n === n.trim();
      if (!['zlatko'].includes(n.toLowerCase())) expect(ok, n).toBe(db.test(n));
    }
  });
  it('suggests an ASCII nickname from a first name', () => {
    expect(suggestNickname('Žiga')).toBe('Ziga');
    expect(suggestNickname('Jo')).toBe('');
    expect(suggestNickname('Anna-Lena Müller')).toBe('AnnaLenaMuller');
  });
});
