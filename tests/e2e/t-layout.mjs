// Header fits on one line, sticky offsets follow it, and the librarian never covers controls.
import { chromium } from 'playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const page = async (width, height = 860) => {
  const ctx = await b.newContext({ viewport: { width, height } });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  return { ctx, p };
};
const go = async (p, h, sel = 'main') => { await p.goto(base + h); await p.waitForSelector(sel); await p.waitForTimeout(500); };
// Rectangles of the librarian's visible parts vs. visible controls.
const overlaps = (p, selectors) =>
  p.evaluate((sels) => {
    const lib = [...document.querySelectorAll('.librarian__bubble, .librarian__figure')].filter((e) => e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true })).map((e) => e.getBoundingClientRect());
    const hits = [];
    // The controls themselves, not their (often full-width) containers.
    for (const s of sels)
      for (const el of document.querySelectorAll(`${s} :is(a, button, input, select, textarea, summary)`)) {
        if (!el.checkVisibility?.()) continue;
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        for (const l of lib) if (l.left < r.right && l.right > r.left && l.top < r.bottom && l.bottom > r.top) hits.push(s);
      }
    return hits;
  }, selectors);
const CONTROLS = ['.dock', '.dock-panel', '.volume__actions', '.chapter-nav', '.room-actions', '.room-begin', '.threshold__actions', '.threshold__wings', '.threshold__deck', '.results__bar', '.editor__nav'];

try {
  for (const w of [1440, 1280, 1180]) {
    const { ctx, p } = await page(w);
    await go(p, '#/', 'main h1');
    const tops = await p.locator('.site-nav a').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    ok(`nav on one line at ${w}px`, tops.length >= 5 && new Set(tops).size === 1, JSON.stringify(tops));
    const h = await p.locator('.site-header').evaluate((e) => e.getBoundingClientRect().height);
    ok(`header is a single row at ${w}px`, h < 70, String(h));
    ok(`no drawer button at ${w}px`, !(await p.locator('.drawer-btn').isVisible()));
    await ctx.close();
  }
  for (const w of [1100, 390]) {
    const { ctx, p } = await page(w);
    await go(p, '#/', 'main h1');
    ok(`drawer at ${w}px`, (await p.locator('.drawer-btn').isVisible()) && !(await p.locator('.site-nav').isVisible()));
    ok(`no sideways scroll at ${w}px`, (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1);
    await p.locator('.drawer-btn').click();
    ok(`search reachable from the drawer at ${w}px`, await p.locator('.drawer .drawer__search').isVisible());
    await ctx.close();
  }

  const { ctx, p } = await page(1280);
  // Search icon: lands on the stacks with the search box focused.
  await go(p, '#/community');
  await p.getByRole('link', { name: 'Search the stacks' }).click();
  const focused = await p
    .waitForFunction(() => document.activeElement?.matches('.stacks input[type="search"]'), null, { timeout: 4000 })
    .then(() => true, () => false);
  ok('search icon focuses the archive search', focused);
  // Reading mode now lives in Comfort.
  await p.getByRole('button', { name: 'Comfort settings' }).click();
  await p.locator('.menu__panel').getByRole('group', { name: 'Reading' }).getByRole('button', { name: 'Distraction-free' }).click();
  ok('reading mode in Comfort', (await p.evaluate(() => JSON.parse(localStorage.getItem('kindly.prefs.v2') || '{}').mode)) === 'focus');
  await p.locator('.menu__panel').getByRole('group', { name: 'Reading' }).getByRole('button', { name: 'Immersive' }).click();
  ok('librarian steps aside while a menu is open', !(await p.locator('.librarian').isVisible()));
  await p.keyboard.press('Escape');

  // Librarian: speaks once per section per visit, never over controls.
  const ctx2 = await b.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx2.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const q = await ctx2.newPage();
  await go(q, '#/stacks', 'main h1');
  ok('librarian greets on first arrival', await q.locator('.librarian__bubble').isVisible());
  ok('greeting covers no controls (archive)', (await overlaps(q, CONTROLS)).length === 0, (await overlaps(q, CONTROLS)).join(','));
  await q.evaluate(() => document.getElementById('results')?.scrollIntoView());
  await q.waitForTimeout(400);
  ok('greeting leaves when you scroll', !(await q.locator('.librarian__bubble').count()));
  ok('figure covers no controls among the shelves', (await overlaps(q, CONTROLS)).length === 0, (await overlaps(q, CONTROLS)).join(','));
  await go(q, '#/community');
  await go(q, '#/stacks', 'main h1');
  ok('no second greeting in the same section', !(await q.locator('.librarian__bubble').count()));
  await go(q, '#/story/angel-lantern-room', '.room-begin');
  ok('quiet on story pages', !(await q.locator('.librarian__bubble').count()));
  ok('nothing covers the story page actions', (await overlaps(q, CONTROLS)).length === 0, (await overlaps(q, CONTROLS)).join(','));
  await go(q, '#/story/angel-lantern-room/1', '.room .cv-text p');
  await q.locator('.chapter-nav').scrollIntoViewIfNeeded();
  await q.waitForTimeout(500);
  ok('nothing covers chapter navigation', (await overlaps(q, CONTROLS)).length === 0, (await overlaps(q, CONTROLS)).join(','));
  await q.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await q.waitForTimeout(600);
  ok('librarian steps aside at the page end', !(await q.locator('.librarian').isVisible()));

  // Sticky dock sits right under the header.
  await q.evaluate(() => scrollTo(0, 900));
  await q.waitForTimeout(300);
  const [hb, dt] = await q.evaluate(() => [document.querySelector('.site-header').getBoundingClientRect().bottom, document.querySelector('.dock').getBoundingClientRect().top]);
  ok('reader dock sits under the header', Math.abs(hb - dt) <= 1.5, `${hb} vs ${dt}`);
  await q.locator('.dock').getByRole('button', { name: 'Settings' }).click();
  await q.waitForTimeout(200);
  const [db, pt] = await q.evaluate(() => [document.querySelector('.dock').getBoundingClientRect().bottom, document.querySelector('.dock-panel').getBoundingClientRect().top]);
  ok('settings panel opens below the dock', pt >= db - 1, `${db} vs ${pt}`);
  await ctx2.close();

  // Story page: rating, warnings and fandom visible; the long tag lists fold away.
  await go(p, '#/story/angel-lantern-room', '.room-begin');
  ok('begin reading is the first action', (await p.locator('.room-begin .btn--begin').innerText()).includes('Begin reading'));
  ok('warnings always visible', await p.locator('.meta .tags--warn').first().isVisible());
  ok('tag lists folded', (await p.locator('.meta-more').getAttribute('open')) === null && !(await p.locator('.meta-more dd').first().isVisible()));
  await p.locator('.meta-more > summary').click();
  ok('tag lists open on request', await p.locator('.meta-more dd').first().isVisible());
  await ctx.close();
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
