// Accounts, sign-in and the real league, end to end with the Supabase network mocked (needs `npm run dev`).
//   node scripts/play-accounts.mjs [--h=812|630]   → screenshots/accounts-*-<height>.png
// Supabase is never contacted: page.route() answers the auth and REST endpoints from an in-memory fake, so the
// flows (code sign-in, nickname taken / ok, upload of the guest save, the board, sign out) run for real in the app.
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const base = process.env.SHOT_URL ?? 'http://localhost:5173/';
const only = (process.argv.find((a) => a.startsWith('--h=')) ?? '').slice(4);
const HEIGHTS = only ? [Number(only)] : [812, 630];
const CLOCK = '2026-12-02T18:00:00'; // Wednesday of 2026-W49
const SB = 'https://kojiphpfegjwdfgglnsl.supabase.co';
const progress = JSON.parse(fs.readFileSync('scripts/seeds/progress.json', 'utf8'));
const guestSeed = JSON.stringify({ ...progress, state: { ...progress.state, name: 'Alex', notifyPrimed: true, xpByDay: { '2026-12-01': 60, '2026-12-02': 35 } } });
fs.mkdirSync('screenshots', { recursive: true });

const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chromium' })).catch(() => chromium.launch({ channel: 'chrome' }));
let failed = false;
const fail = (m) => {
  failed = true;
  console.error('FAIL:', m);
};

const USER = { id: '6a1c8a52-0000-4000-8000-00000000a1ec', aud: 'authenticated', role: 'authenticated', email: 'alex@example.com', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-02T17:00:00Z' };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const JWT = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: USER.id, exp: 4102444800, role: 'authenticated', aud: 'authenticated' })}.sig`;
const SESSION = { access_token: JWT, refresh_token: 'r1', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: USER };
// other learners on this week's board (nickname + XP only: that is all the league ever sees)
const BOARD = [
  ['Lucia_ES', 210],
  ['matteo.b', 160],
  ['Hanna', 128],
  ['Jakub99', 74],
  ['emma-fr', 52],
  ['Deniz', 40],
  ['Aino_K', 15],
].map(([nickname, xp], i) => ({ user_id: `u${i}`, xp, profiles: { nickname } }));

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };

/** Route every Supabase call to an in-memory fake. `db` starts as given and records writes. */
async function mockSupabase(page, db) {
  await page.route(`${SB}/**`, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: CORS, body: body === undefined ? '' : JSON.stringify(body) });
    if (method === 'OPTIONS') return route.fulfill({ status: 200, headers: CORS });
    const p = url.pathname;
    db.calls.push(`${method} ${p}${url.search}`);
    if (p === '/auth/v1/otp') return json(200, {});
    if (p === '/auth/v1/verify') {
      const body = req.postDataJSON();
      return body.token === '123456' ? json(200, SESSION) : json(403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' });
    }
    if (p === '/auth/v1/user') return json(200, USER);
    if (p === '/auth/v1/logout') return route.fulfill({ status: 204, headers: CORS });
    if (p.startsWith('/auth/v1/token')) return json(200, SESSION);
    const table = p.replace('/rest/v1/', '');
    const single = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object');
    const out = (rows) => (single ? (rows.length ? json(200, rows[0]) : json(406, { code: 'PGRST116', message: 'no rows' })) : json(200, rows));
    if (method === 'GET') {
      if (table === 'profiles') return out(db.nickname ? [{ nickname: db.nickname }] : []);
      if (table === 'progress') return out(db.progress ? [db.progress] : []);
      if (table === 'weekly_xp') return out([...BOARD, ...(db.weekly ? [{ user_id: USER.id, xp: db.weekly.xp, profiles: { nickname: db.nickname } }] : [])].sort((a, b) => b.xp - a.xp));
    }
    if (method === 'POST') {
      const body = req.postDataJSON();
      if (table === 'profiles') {
        if (String(body.nickname).toLowerCase() === 'lucia_es') return json(409, { code: '23505', message: 'duplicate key value violates unique constraint "profiles_nickname_lower_key"' });
        db.nickname = body.nickname;
        return json(201);
      }
      if (table === 'progress') return (db.progress = body), json(201);
      if (table === 'weekly_xp') return (db.weekly = body), json(201);
      if (table === 'rpc/delete_my_account') return json(204);
    }
    return json(404, { code: 'PGRST205', message: 'not mocked: ' + p });
  });
}

async function open(h, { seed = null, signedIn = false, db = { calls: [] }, hash = '/' } = {}) {
  const page = await browser.newPage({ viewport: { width: 375, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date(CLOCK));
  await mockSupabase(page, db);
  await page.addInitScript(
    ([seed, session, signedIn, nickname, uid]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      if (seed) localStorage.setItem('slovingo-save-v1', seed);
      if (signedIn) {
        localStorage.setItem('slovingo-auth', JSON.stringify(session));
        localStorage.setItem('slovingo-account-v1', JSON.stringify({ state: { userId: uid, nickname, meta: { linkedTo: uid, lastRemoteAt: 1, localUpdatedAt: 1, dirty: false }, inviteSeen: true, board: null }, version: 0 }));
      }
    },
    [seed, SESSION, signedIn, db.nickname ?? null, USER.id],
  );
  await page.goto(base + '#' + hash);
  return { page, errors, db };
}

for (const h of HEIGHTS) {
  const tag = `-${h}`;
  // 1. welcome (fresh install), then "I already have an account": email → code (a wrong one first) → nickname (taken, then ok) → done
  {
    const { page, errors } = await open(h);
    await page.getByTestId('welcome').waitFor();
    await page.waitForTimeout(2200);
    await page.screenshot({ path: `screenshots/accounts-welcome${tag}.png` });
    await page.getByTestId('welcome-signin').click();
    await page.getByTestId('signin-email-input').fill('alex@example.com');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `screenshots/accounts-signin-email${tag}.png` });
    await page.getByTestId('signin-send').click();
    await page.getByTestId('signin-code-input').waitFor();
    await page.getByTestId('signin-code-input').pressSequentially('111111');
    await page.getByText('That code isn’t right').waitFor({ timeout: 4000 }).catch(() => fail('wrong code message'));
    await page.getByTestId('signin-code-input').pressSequentially('123');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `screenshots/accounts-signin-code${tag}.png` });
    await page.getByTestId('signin-code-input').pressSequentially('456');
    await page.getByTestId('signin-nick-input').waitFor();
    await page.getByTestId('signin-nick-input').fill('lucia_es');
    await page.getByTestId('signin-nick-save').click();
    await page.getByText('is taken').waitFor({ timeout: 4000 }).catch(() => fail('taken message'));
    await page.getByTestId('signin-nick-input').fill('Alex_MB');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `screenshots/accounts-signin-nickname${tag}.png` });
    await page.getByTestId('signin-nick-save').click();
    await page.getByTestId('signin-done').waitFor();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `screenshots/accounts-signin-done${tag}.png` });
    // a new account with nothing to download: Continue leads into onboarding
    await page.getByTestId('signin-continue').click();
    await page.getByText('Nice to meet you!').waitFor({ timeout: 4000 }).catch(() => fail('no onboarding after a fresh sign-in'));
    if (errors.length) fail('sign-in page errors: ' + errors.join(' | '));
    await page.close();
  }
  // 2. a guest with progress: the save-invite sheet, the guest league card, then saving from the league
  {
    const { page, errors, db } = await open(h, { seed: guestSeed });
    await page.getByTestId('save-invite').waitFor({ timeout: 6000 }).catch(() => fail('no save invite'));
    await page.waitForTimeout(900);
    await page.screenshot({ path: `screenshots/accounts-save-invite${tag}.png` });
    await page.getByText('Maybe later').click();
    await page.evaluate(() => (location.hash = '#/league'));
    await page.getByTestId('league-guest').waitFor();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `screenshots/accounts-league-guest${tag}.png` });
    if (db.calls.length) fail('guest made Supabase calls: ' + db.calls.join(', '));
    await page.getByRole('button', { name: 'Save my progress' }).click();
    await page.getByTestId('signin-email-input').fill('alex@example.com');
    await page.getByTestId('signin-send').click();
    await page.getByTestId('signin-code-input').pressSequentially('123456');
    await page.getByTestId('signin-nick-input').waitFor();
    if ((await page.getByTestId('signin-nick-input').inputValue()) !== 'Alex') fail('nickname suggestion');
    await page.getByTestId('signin-nick-input').fill('Alex_MB');
    await page.getByTestId('signin-nick-save').click();
    await page.getByTestId('signin-done').waitFor();
    if (!db.progress || db.progress.data.xpTotal !== progress.state.xpTotal) fail('guest save not uploaded: ' + JSON.stringify(db.progress?.data?.xpTotal));
    if (!db.weekly || db.weekly.xp !== 95 || db.weekly.week !== '2026-W49') fail('weekly xp: ' + JSON.stringify(db.weekly));
    if (errors.length) fail('guest page errors: ' + errors.join(' | '));
    await page.close();
  }
  // 3. signed in: the real board, Profile's account section, sign out
  {
    const db = { calls: [], nickname: 'Alex_MB' };
    const { page, errors } = await open(h, { seed: guestSeed, signedIn: true, db, hash: '/league' });
    await page.getByTestId('league-table').waitFor({ timeout: 8000 });
    await page.waitForTimeout(1400);
    await page.screenshot({ path: `screenshots/accounts-league${tag}.png` });
    const rows = (await page.locator('[data-testid="league-table"] li').allInnerTexts()).filter((t) => /XP/.test(t));
    if (rows.length !== 8) fail('board rows: ' + rows.length);
    if (!rows.some((n) => n.includes('Alex_MB') && n.includes('95 XP'))) fail('my row: ' + rows.join(' / '));
    if (rows.some((n) => n.includes('@'))) fail('an email on the board');
    await page.locator('[data-you]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `screenshots/accounts-league-you${tag}.png` });
    await page.evaluate(() => (location.hash = '#/profile'));
    await page.getByTestId('profile-account').waitFor();
    await page.getByTestId('profile-account').scrollIntoViewIfNeeded();
    await page.evaluate(() => document.querySelector('.scroll')?.scrollBy(0, 80));
    await page.waitForTimeout(700);
    await page.screenshot({ path: `screenshots/accounts-profile${tag}.png` });
    if ((await page.getByTestId('profile-nickname').textContent()) !== 'Alex_MB') fail('profile nickname');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByTestId('profile-confirm').click();
    await page.getByTestId('welcome').waitFor({ timeout: 6000 }).catch(() => fail('no welcome after sign out'));
    const left = await page.evaluate(() => [localStorage.getItem('slovingo-auth'), JSON.parse(localStorage.getItem('slovingo-save-v1')).state.xpTotal]);
    if (left[0] || left[1] !== 0) fail('sign out left data: ' + JSON.stringify(left));
    if (errors.length) fail('signed-in page errors: ' + errors.join(' | '));
    await page.close();
  }
  // 4. a guest's Profile card
  {
    const { page } = await open(h, { seed: guestSeed, hash: '/profile' });
    await page.getByText('Maybe later').click({ timeout: 6000 }).catch(() => {});
    await page.getByTestId('save-card').scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    await page.screenshot({ path: `screenshots/accounts-profile-guest${tag}.png` });
    await page.close();
  }
  console.log(`${h}: done`);
}
await browser.close();
if (failed) process.exit(1);
console.log('all account flows ok');
