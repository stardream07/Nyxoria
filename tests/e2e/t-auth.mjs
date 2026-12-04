// Demo sign-in: guests read freely but are asked to sign in before acting; sign-up validation; sign in, out and back;
// wrong passwords refused without saying which part was wrong; judge accounts; no plain passwords in storage;
// sessions survive a reload; old browsers stay signed in; reset demo data.
import { chromium } from 'playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const open = async (init) => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => localStorage.setItem('kindly.entrance.v1', '1'));
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  return { ctx, p };
};
const go = async (p, h) => { await p.goto(base + h); await p.waitForTimeout(500); };
const session = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('kindly.session.v1') || 'null'));

try {
  // ---- A new visitor is a guest who can read.
  {
    const { ctx, p } = await open();
    await go(p, '#/');
    ok('new visitor is a guest', (await session(p))?.userId === null);
    ok('header offers sign in', (await p.locator('.header-signin').count()) === 1);
    ok('guest sees no unread counts', (await p.locator('.site-header .nav-badge').count()) === 0);
    await go(p, '#/story/angel-lantern-room/1');
    await p.waitForSelector('.cv-text p');
    ok('guest can read', (await p.locator('.cv-text p').count()) > 3);
    ok('guest sees a sign-in note instead of the comment box', (await p.locator('.signin-note', { hasText: 'to comment' }).count()) >= 1 && (await p.getByLabel('Comment', { exact: true }).count()) === 0);
    ok('follow becomes sign in', (await p.getByRole('link', { name: 'Sign in to follow' }).count()) >= 1);
    ok('bookmark becomes sign in', (await p.getByRole('link', { name: 'Sign in to bookmark' }).count()) >= 1);
    await go(p, '#/write/new');
    ok('writing is gated', (await p.locator('main h1').textContent()) === 'Sign in to write');
    await go(p, '#/atelier/dreams');
    ok('Atelier is gated', (await p.locator('main h1').textContent()) === 'Sign in to open the Atelier');
    await go(p, '#/gallery/new');
    ok('sharing art is gated', (await p.locator('main h1').textContent()) === 'Sign in to share artwork');

    // The gate sends you back after signing in.
    await go(p, '#/write/new');
    await p.locator('.signin-gate').getByRole('link', { name: 'Sign in', exact: true }).click();
    await p.waitForSelector('.ledger__form');
    ok('gate links to sign in with a return path', decodeURIComponent(p.url()).includes('next=/write/new'));
    ok('judge accounts listed', (await p.locator('.ledger__judges').innerText()).includes('judge') && (await p.locator('.ledger__judges').innerText()).includes('kiroween'));
    await p.getByLabel('Username').fill('judge');
    await p.getByLabel('Password').fill('wrong-password');
    await p.getByRole('button', { name: 'Sign in', exact: true }).click();
    await p.waitForTimeout(300);
    const err = await p.locator('.ledger__form .error-box').innerText();
    ok('wrong password refused', err.includes('don’t match'));
    await p.getByLabel('Username').fill('nobody-here');
    await p.getByRole('button', { name: 'Sign in', exact: true }).click();
    await p.waitForTimeout(300);
    ok('unknown user gets the same message', (await p.locator('.ledger__form .error-box').innerText()) === err);
    await p.locator('.ledger__judges li', { hasText: 'judge' }).getByRole('button', { name: 'Fill in' }).click();
    await p.getByRole('button', { name: 'Sign in', exact: true }).click();
    await p.waitForTimeout(700);
    ok('judge signs in and returns', p.url().endsWith('#/write/new') && (await session(p))?.userId === 'judge');
    ok('writing opens once signed in', (await p.locator('.editor').count()) === 1);
    ok('header shows the judge', (await p.locator('.user-menu__btn').getAttribute('aria-label')).startsWith('Judge'));
    await p.reload();
    await p.waitForTimeout(500);
    ok('session survives a reload', (await session(p))?.userId === 'judge' && (await p.locator('.header-signin').count()) === 0);

    // Sign out.
    await p.locator('.user-menu__btn').click();
    await p.locator('.site-tools').getByRole('menuitem', { name: 'Sign out' }).click();
    await p.waitForTimeout(400);
    ok('sign out returns to guest', (await session(p))?.userId === null && (await p.locator('.header-signin').count()) === 1);
    ok('signing out keeps the data', !!(await p.evaluate(() => JSON.parse(localStorage.getItem('kindly.social.v3')).users.judge)));
    await ctx.close();
  }

  // ---- Sign up.
  {
    const { ctx, p } = await open();
    await go(p, '#/signup');
    await p.getByRole('button', { name: 'Sign the ledger' }).click();
    const box = p.locator('.ledger__form .error-box');
    ok('empty form explains', (await box.innerText()).includes('Write the name') && (await box.innerText()).includes('3 to 20'));
    await p.getByLabel('Name readers will see').fill('Moth Reader');
    await p.getByLabel('Username').fill('wren');
    await p.locator('input[autocomplete="new-password"]').first().fill('short');
    await p.getByRole('button', { name: 'Sign the ledger' }).click();
    ok('taken username refused', (await box.innerText()).includes('taken'));
    ok('short password refused', (await box.innerText()).includes('at least 8'));
    await p.getByLabel('Username').fill('Moth Reader!');
    await p.getByRole('button', { name: 'Sign the ledger' }).click();
    ok('bad characters refused', (await box.innerText()).includes('letters, digits or dashes'));
    await p.getByLabel('Username').fill('Moth-Reader');
    await p.locator('input[autocomplete="new-password"]').first().fill('lanterns-at-dusk');
    await p.getByLabel('Password again', { exact: true }).fill('lanterns-at-noon');
    await p.getByRole('button', { name: 'Sign the ledger' }).click();
    ok('passwords must match', (await box.innerText()).includes('different'));
    await p.getByLabel('Password again', { exact: true }).fill('lanterns-at-dusk');
    await p.getByRole('button', { name: 'Sign the ledger' }).click();
    await p.waitForTimeout(800);
    const s = await session(p);
    const db = await p.evaluate(() => JSON.parse(localStorage.getItem('kindly.social.v3')));
    const u = db.users[s?.userId];
    ok('account created and signed in', u?.name === 'Moth Reader' && u.handle === 'moth-reader');
    ok('lands on the new profile', p.url().endsWith('#/author/me') && (await p.locator('main h1').first().textContent()).includes('Moth Reader'));
    const everything = await p.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k)).join('\n'));
    ok('no plain password stored anywhere', !everything.includes('lanterns-at-dusk') && !everything.includes('kiroween') && !everything.includes('lantern"'));
    ok('stored as a salted hash', /^[0-9a-f]{64}$/.test(u.auth?.hash ?? '') && (u.auth?.salt ?? '').length >= 16);

    // Sign out, then back in with the new account (case doesn't matter in the username).
    await p.locator('.user-menu__btn').click();
    await p.locator('.site-tools').getByRole('menuitem', { name: 'Sign out' }).click();
    await go(p, '#/signin');
    await p.getByLabel('Username').fill('MOTH-READER');
    await p.getByLabel('Password').fill('lanterns-at-dusk');
    await p.getByRole('button', { name: 'Sign in', exact: true }).click();
    await p.waitForTimeout(700);
    ok('signs back in', (await session(p))?.userId === s.userId);

    // Wren's account owns Wren's stories.
    await p.locator('.user-menu__btn').click();
    await p.locator('.site-tools').getByRole('menuitem', { name: 'Sign out' }).click();
    await go(p, '#/signin');
    await p.locator('.ledger__judges li', { hasText: 'wren' }).getByRole('button', { name: 'Fill in' }).click();
    await p.getByRole('button', { name: 'Sign in', exact: true }).click();
    await p.waitForTimeout(700);
    await go(p, '#/author/me');
    ok('wren signs in to her own profile', (await p.locator('main h1').first().textContent()).includes('Wren Lantern') && (await p.locator('main').innerText()).includes('The Angel in the Lantern Room'));

    // Reset demo data.
    await go(p, '#/signin');
    await p.getByRole('button', { name: 'Reset demo data' }).click();
    await p.getByRole('button', { name: 'Yes, erase and reset' }).click();
    await p.waitForTimeout(1500);
    await p.waitForSelector('.ledger__form');
    const after = await p.evaluate(() => JSON.parse(localStorage.getItem('kindly.social.v3') || '{}'));
    ok('reset removes new accounts and signs out', !Object.values(after.users ?? {}).some((x) => x.handle === 'moth-reader') && (await session(p))?.userId === null);
    await p.getByLabel('Username').fill('judge');
    await p.getByLabel('Password').fill('kiroween');
    await p.getByRole('button', { name: 'Sign in', exact: true }).click();
    await p.waitForTimeout(700);
    ok('reset brings back the judge account', (await session(p))?.userId === 'judge');
    await ctx.close();
  }

  // ---- A browser that had data before sign-in existed stays signed in as its profile.
  {
    const { ctx, p } = await open(() => {
      if (localStorage.getItem('kindly.social.v3')) return;
      localStorage.setItem('kindly.social.v3', JSON.stringify({ v: 3, current: 'me', users: { me: { id: 'me', name: 'Old Reader' } }, follows: {}, blocks: {}, conversations: [], notifications: [], announcements: [], comments: [], reports: [], threads: [], collections: [], library: {}, activity: [], storySettings: {} }));
    });
    await go(p, '#/');
    ok('older saves stay signed in', (await session(p))?.userId === 'me' && (await p.locator('.header-signin').count()) === 0);
    await ctx.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
