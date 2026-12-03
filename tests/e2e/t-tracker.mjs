// Chapter tracker: "New: chapter N" and "Continue at chapter N" for works the reader has started; it clears once
// read, finished works have none, and it shows in My Library (reading, bookmarks), Following and archive cards.
import { chromium } from 'playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const TEA = 'tea-for-the-recently-deceased';

try {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('kindly.entrance.v1', '1');
    if (!localStorage.getItem('kindly.session.v1')) localStorage.setItem('kindly.session.v1', JSON.stringify({ userId: 'judge' }));
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  const go = async (h) => { await p.goto(base + h); await p.waitForTimeout(500); };
  const item = (title) => p.locator('.lib-item', { has: p.locator('.lib-item__title', { hasText: title }) });

  // The judge read chapter 1 of Tea in October; chapter 2 was published in November.
  await go('#/library');
  const reading = item('Tea for the Recently Deceased');
  ok('currently reading lists it', (await reading.count()) === 1);
  ok('new chapter badge', (await reading.locator('.tracker__new').textContent()) === 'New: chapter 2');
  ok('continue link to the unread chapter', (await reading.getByRole('link', { name: 'Continue at chapter 2' }).getAttribute('href')) === `#/story/${TEA}/2`);
  await go('#/library/bookmarks');
  ok('bookmarks show it too', (await item('Tea for the Recently Deceased').locator('.tracker__new').count()) === 1);
  await go('#/following');
  ok('following feed shows it', (await p.locator('main .tracker', { hasText: 'Continue at chapter 2' }).count()) >= 1);
  await go('#/stacks');
  await p.waitForSelector('.volume');
  const card = p.locator('.volume', { has: p.locator('.volume__title', { hasText: 'Tea for the Recently Deceased' }) });
  ok('archive card shows it', (await card.locator('.tracker__new').textContent()) === 'New: chapter 2');
  const fresh = p.locator('.volume', { has: p.locator('.volume__title', { hasText: 'Small Garden' }) });
  ok('unstarted works just say Read', (await fresh.locator('.tracker').count()) === 0 && (await fresh.getByRole('link', { name: 'Read', exact: true }).count()) === 1);

  // Following the link opens chapter 2; reading it to the end clears the tracker.
  await card.getByRole('link', { name: 'Continue at chapter 2' }).click();
  await p.waitForSelector('.cv-text p');
  await p.waitForTimeout(600);
  ok('opens the new chapter', p.url().endsWith(`#/story/${TEA}/2`));
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(1500);
  await go('#/library/completed');
  ok('finished after reading it', (await item('Tea for the Recently Deceased').count()) === 1);
  await go('#/stacks');
  await p.waitForSelector('.volume');
  ok('tracker gone once read', (await card.locator('.tracker').count()) === 0 && (await card.getByRole('link', { name: 'Read again' }).count()) === 1);

  // Half-way through a chapter: continue where you stopped, not marked new.
  await p.evaluate((sid) => {
    const d = JSON.parse(localStorage.getItem('kindly.social.v3'));
    d.library.judge.progress[sid] = { chapterId: 'c1', pct: 0.4, done: [], at: Date.now() };
    d.library.judge.seen[sid] = Date.now();
    localStorage.setItem('kindly.social.v3', JSON.stringify(d));
  }, 'angel-lantern-room');
  await p.reload();
  await go('#/library');
  const angel = item('The Angel in the Lantern Room');
  ok('mid-chapter: continue there', (await angel.getByRole('link', { name: 'Continue at chapter 1' }).getAttribute('href')).startsWith('#/story/angel-lantern-room/1?at=0.400'));
  ok('mid-chapter: not new', (await angel.locator('.tracker__new').count()) === 0);
  await ctx.close();
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
