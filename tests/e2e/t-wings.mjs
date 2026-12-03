// The Threshold and the labyrinth wings: real pages, reachable by keyboard, built from the archive's data.
import { chromium } from 'playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const open = async (opts = {}) => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, ...opts });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  return { ctx, p };
};
const go = async (p, h, sel = 'main h1') => { await p.goto(base + h); await p.waitForSelector(sel, { timeout: 15000 }); await p.waitForTimeout(500); };
const WINGS = ['#/stacks', '#/fandoms', '#/wing/genres', '#/wing/new', '#/wing/rare', '#/wing/collections', '#/wing/authors'];
try {
  const { ctx, p } = await open();
  await go(p, '#/');
  ok('Threshold is the home page', (await p.locator('#threshold-title').innerText()) === 'Nyxoria');
  ok('Enter the stacks action', (await p.locator('.threshold__actions a', { hasText: 'Enter the stacks' }).getAttribute('href')) === '#/stacks');
  const tiles = await p.locator('.threshold__wings a').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
  ok('a framed door for every wing', WINGS.every((w) => tiles.includes(w)), tiles.join(' '));
  ok('no dead tiles', tiles.length === WINGS.length);
  ok('tile counts from data', (await p.locator('.wing-frame', { hasText: 'Rare books' }).innerText()).includes('10 books'));

  // Every wing door can be reached with the keyboard alone.
  await p.locator('body').click({ position: { x: 5, y: 300 } });
  const seen = new Set();
  for (let i = 0; i < 70; i++) {
    await p.keyboard.press('Tab');
    const h = await p.evaluate(() => document.activeElement?.closest('.threshold__wings') ? document.activeElement.getAttribute('href') : null);
    if (h) seen.add(h);
    if (seen.size === WINGS.length) break;
  }
  ok('every wing reachable by Tab', seen.size === WINGS.length, [...seen].join(' '));
  await p.locator('.threshold__wings a[href="#/wing/rare"]').focus();
  await p.keyboard.press('Enter');
  await p.waitForSelector('.wing--rare h1');
  await p.waitForTimeout(450);
  ok('Enter opens the wing', (await p.evaluate(() => location.hash)) === '#/wing/rare');

  // Wings show real shelves.
  ok('rare wing: 10 books', (await p.locator('.wing--rare .book-row > li').count()) === 10);
  ok('rare wing: oldest first', (await p.locator('.wing--rare .book-row__title').first().innerText()) === 'The Legend of Sleepy Hollow');
  ok('doorways to neighbours', (await p.locator('.doorways__main a').evaluateAll((els) => els.map((e) => e.getAttribute('href')))).join() === '#/wing/new,#/wing/collections');
  ok('way back to the Threshold', (await p.locator('.doorways__more a', { hasText: 'Back to the Threshold' }).count()) === 1);

  await go(p, '#/wing/collections');
  ok('collections wing: demo bookcase', (await p.locator('.bookcase h3', { hasText: 'Gentle horrors' }).count()) === 1);
  ok('bookcase credits its keeper', (await p.locator('.bookcase', { hasText: 'Gentle horrors' }).locator('.user-chip').innerText()).includes('Wren Lantern'));
  ok('bookcase shows its books', (await p.locator('.bookcase', { hasText: 'Gentle horrors' }).locator('.bookcase__books li').count()) === 2);

  await go(p, '#/wing/new');
  const firstNew = await p.locator('.wing--new .book-row__title').first().innerText();
  ok('new arrivals: newest first', firstNew === 'Dreams', firstNew);
  ok('new arrivals: no rare books', !(await p.locator('.wing--new .book-row__title', { hasText: 'A Christmas Carol' }).count()));
  ok('fresh chapters ledger', (await p.locator('.ledger li').count()) >= 5);

  await go(p, '#/wing/genres');
  const angst = p.locator('.genre-door', { hasText: 'Angst' });
  ok('genre doors with counts', (await angst.innerText()).includes('2 volumes'));
  await angst.click();
  await p.waitForSelector('.shelf .volume');
  await p.waitForTimeout(450);
  ok('a genre door opens the stacks on that tag', (await p.evaluate(() => location.hash)).startsWith('#/stacks?tag=Angst') && (await p.locator('.shelf .volume').count()) === 2);

  await go(p, '#/wing/authors');
  ok('author studies list demo writers', (await p.locator('.study__name').count()) >= 4);
  ok('follow from a study', (await p.locator('.study', { hasText: 'Wren Lantern' }).getByRole('button', { name: '+ Follow author' }).count()) === 1);
  ok('classic authors link to the stacks', (await p.locator('.old-hands a', { hasText: 'Charles Dickens' }).getAttribute('href')).startsWith('#/stacks?q=Charles'));

  // Old links still work.
  await go(p, '#/?fandom=The%20Iliad', '.shelf .volume');
  ok('old archive links open the stacks', (await p.evaluate(() => location.hash)).startsWith('#/stacks?fandom=The') && (await p.locator('.shelf .volume').count()) === 1);
  await go(p, '#/wing/nowhere');
  ok('unknown wing is a blank wall', (await p.locator('main h1').innerText()) === 'No wing by that name');

  // From the Library: steps through notes only when asked (no autoplay).
  await go(p, '#/');
  const first = await p.locator('.note-card__text').innerText();
  await p.waitForTimeout(3000);
  ok('notes do not change by themselves', (await p.locator('.note-card__text').innerText()) === first);
  await p.getByRole('button', { name: 'Next note' }).click();
  ok('next note', (await p.locator('.note-card__text').innerText()) !== first && (await p.locator('.notes__count').innerText()).startsWith('2 of'));
  await p.getByRole('button', { name: 'Previous note' }).click();
  ok('previous note', (await p.locator('.note-card__text').innerText()) === first);
  ok('journey shows unread inbox', (await p.locator('.journey__list a', { hasText: 'Inbox' }).locator('.nav-badge').innerText()) === '1');
  ok('trending shows three books', (await p.locator('.trending__list > li').count()) === 3);
  ok('header Archive link opens the stacks', (await p.locator('.site-nav a', { hasText: 'Archive' }).getAttribute('href')) === '#/stacks');
  ok('brand returns to the Threshold', (await p.locator('.brand').getAttribute('href')) === '#/');
  await ctx.close();

  // Reduced motion: the corridor stays still.
  const rm = await open({ reducedMotion: 'reduce' });
  await go(rm.p, '#/');
  await rm.p.evaluate(() => scrollTo(0, 400));
  await rm.p.waitForTimeout(300);
  ok('no corridor drift with reduced motion', (await rm.p.locator('.threshold__hero').evaluate((e) => e.style.getPropertyValue('--sy'))) === '');
  await rm.ctx.close();
  const mv = await open();
  await go(mv.p, '#/');
  await mv.p.evaluate(() => scrollTo(0, 400));
  await mv.p.waitForTimeout(300);
  ok('corridor drifts as you scroll', Number(await mv.p.locator('.threshold__hero').evaluate((e) => e.style.getPropertyValue('--sy'))) > 0);
  await mv.ctx.close();
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
