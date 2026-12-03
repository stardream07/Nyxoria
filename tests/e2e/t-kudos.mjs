// Kudos and AO3-style public counts: one per account, guests counted once per browser, names listed,
// no kudos on your own work, the author is notified, counts shown on story pages and archive cards, kept on reload.
import { chromium } from 'playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const SID = 'angel-lantern-room';
const open = async (session) => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((s) => {
    localStorage.setItem('kindly.entrance.v1', '1');
    if (!localStorage.getItem('kindly.session.v1')) localStorage.setItem('kindly.session.v1', JSON.stringify({ userId: s }));
  }, session);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  return { ctx, p };
};
const go = async (p, h) => { await p.goto(base + h); await p.waitForTimeout(500); };
const stat = async (scope, k) => (await scope.locator('.work-stats div', { hasText: `${k}:` }).first().locator('dd').textContent()).trim();
const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('kindly.social.v3') || '{}'));

try {
  // ---- A signed-in judge leaves kudos.
  {
    const { ctx, p } = await open('judge');
    await go(p, `#/story/${SID}`);
    await p.waitForSelector('.kudos');
    const box = p.locator('.room-begin .kudos');
    ok('demo kudos shown with names', (await box.locator('.kudos__list').innerText()).includes('Hollyhock') && (await box.locator('.user-chip').count()) === 3);
    ok('public counts on the story page', (await stat(p.locator('.room-begin'), 'Kudos')) === '3' && (await stat(p.locator('.room-begin'), 'Chapters')) === '2/2');
    await box.getByRole('button', { name: /Leave kudos/ }).click();
    await p.waitForTimeout(300);
    ok('kudos left', (await box.getByRole('button', { name: /You left kudos/ }).isDisabled()) && (await stat(p.locator('.room-begin'), 'Kudos')) === '4');
    ok('your name joins the list', (await box.locator('.kudos__list').innerText()).includes('Judge'));
    ok('once per account', (await db(p)).kudos.filter((k) => k.storyId === SID && k.userId === 'judge').length === 1);
    ok('author is notified', (await db(p)).notifications.some((n) => n.userId === 'wren' && n.kind === 'kudos' && n.text.includes('Judge left kudos')));

    // At the end of a chapter too, and the archive card shows it.
    await go(p, `#/story/${SID}/2`);
    await p.waitForSelector('.cv-text p');
    ok('end of chapter shows it', (await p.locator('.room__foot .kudos').getByRole('button', { name: /You left kudos/ }).count()) === 1);
    await go(p, '#/stacks');
    await p.waitForSelector('.volume');
    const card = p.locator('.volume', { has: p.locator('.volume__title', { hasText: 'The Angel in the Lantern Room' }) });
    ok('archive card counts', (await stat(card, 'Kudos')) === '4' && (await card.locator('.volume__stats').innerText()).includes('you left kudos'));
    const nums = await card.locator('.work-stats').innerText();
    ok('card shows AO3-style numbers', ['Words', 'Chapters', 'Comments', 'Kudos', 'Bookmarks', 'Hits'].every((k) => nums.includes(k)));
    await p.reload();
    await go(p, `#/story/${SID}`);
    ok('kudos kept after reload', (await stat(p.locator('.room-begin'), 'Kudos')) === '4');
    // The author sees it in her notifications (switching to her account in this browser).
    await p.evaluate(() => localStorage.setItem('kindly.session.v1', JSON.stringify({ userId: 'wren' })));
    await p.reload();
    await go(p, '#/notifications');
    ok('author sees the kudos notification', (await p.locator('main').innerText()).includes('Judge left kudos on The Angel in the Lantern Room'));
    await ctx.close();
  }

  // ---- The author can't leave kudos on their own work, and sees who did.
  {
    const { ctx, p } = await open('wren');
    await go(p, `#/story/${SID}`);
    await p.waitForSelector('.kudos');
    const btn = p.locator('.room-begin .kudos__btn');
    ok('own work: button disabled with a reason', (await btn.isDisabled()) && (await btn.getAttribute('title')).includes('your own work'));
    await ctx.close();
  }

  // ---- Guests: counted once per browser, as guests.
  {
    const { ctx, p } = await open(null);
    await go(p, `#/story/tea-for-the-recently-deceased`);
    await p.waitForSelector('.kudos');
    const box = p.locator('.room-begin .kudos');
    ok('guest told kudos are nameless', (await box.innerText()).includes('without your name'));
    const before = Number(await stat(p.locator('.room-begin'), 'Kudos'));
    await box.getByRole('button', { name: /Leave kudos/ }).click();
    await p.waitForTimeout(300);
    ok('guest kudos counted', Number(await stat(p.locator('.room-begin'), 'Kudos')) === before + 1 && (await box.locator('.kudos__list').innerText()).includes('1 guest'));
    await p.reload();
    await p.waitForSelector('.kudos');
    ok('guest can’t give twice', (await p.locator('.room-begin .kudos__btn').isDisabled()) && Number(await stat(p.locator('.room-begin'), 'Kudos')) === before + 1);
    const d = await db(p);
    ok('guest kudos stored without a name', d.kudos.some((k) => k.storyId === 'tea-for-the-recently-deceased' && !k.userId && k.guestId));
    await ctx.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
