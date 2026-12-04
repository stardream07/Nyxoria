// Name, lighting modes and contrast.
import { chromium } from 'playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const watch = (pg) => {
  pg.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  pg.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
};
const fresh = async (opts = {}) => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, ...opts });
  // Tests that are not about the entrance skip it.
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('t-entrance')) (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')); });
  const p = await ctx.newPage();
  watch(p);
  return { ctx, p };
};
const settle = (p) => p.waitForTimeout(500);

try {
  const { ctx, p } = await fresh();
  await p.goto(base);
  await p.waitForSelector('main h1');
  await settle(p);
  ok('brand reads Nyxoria', (await p.locator('.brand').textContent())?.trim() === 'Nyxoria');
  ok('document title', (await p.title()) === 'Nyxoria');
  const visible = await p.evaluate(() => document.body.innerText);
  ok('old name gone from visible text', !/Kindly Archive/i.test(visible));

  // Lighting: twilight by default, daylight chosen from Comfort and remembered.
  ok('twilight by default', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'twilight');
  ok('dark color scheme in twilight', (await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme)) === 'dark');
  await p.getByRole('button', { name: 'Comfort' }).click();
  await p.getByRole('group', { name: 'Lighting' }).getByRole('button', { name: 'Daylight' }).click();
  ok('daylight applies at once', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'daylight');
  ok('theme-color follows', (await p.locator('meta[name="theme-color"]').getAttribute('content')) === '#f5eee2');
  // The attribute must already be set when the document is parsed (no flash of twilight).
  await ctx.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.__themeAtDCL = document.documentElement.dataset.theme; }));
  await p.reload();
  await p.waitForSelector('main h1');
  ok('daylight survives reload', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'daylight');
  ok('theme set before first paint', (await p.evaluate(() => window.__themeAtDCL)) === 'daylight');
  await p.getByRole('button', { name: 'Comfort' }).click();
  await p.getByRole('group', { name: 'Lighting' }).getByRole('button', { name: 'Twilight' }).click();
  ok('back to twilight', (await p.evaluate(() => document.documentElement.dataset.theme)) === 'twilight');

  // Story pages: the header wears the story's colours, then the site's again when you leave.
  await p.goto(base + '#/story/small-garden-after-rain/1');
  await p.waitForSelector('.room .cv-text p');
  await settle(p);
  const headerBg = await p.locator('.site-header').evaluate((el) => getComputedStyle(el).getPropertyValue('--text').trim());
  ok('story header uses story text colour', headerBg.toLowerCase() === '#263127', headerBg);
  await p.goto(base + '#/community');
  await p.waitForSelector('main h1');
  await settle(p);
  ok('site header restored after story', !(await p.evaluate(() => 'roomChrome' in document.documentElement.dataset)));
  await ctx.close();

  // Contrast in both lighting modes on Nyxoria's own pages.
  const { contrastFailures } = await import('./contrast.mjs');
  const PAGES = ['#/', '#/fandoms', '#/community', '#/author/wren', '#/library', '#/notifications', '#/write/new', '#/atelier', '#/credits', '#/room/gothic-stair', '#/shelf/col-demo-1', '#/library/discoveries', '#/gallery', '#/art/pd-crane-prince', '#/babel', '#/babel/lx-gege', '#/babel/new', '#/signin', '#/signup', '#/stats'];
  for (const theme of ['twilight', 'daylight']) {
    const t = await fresh();
    await t.ctx.addInitScript((th) => localStorage.setItem('kindly.prefs.v2', JSON.stringify({ siteTheme: th, librarian: false, atmosphere: false })), theme);
    let worst = [];
    let checked = 0;
    for (const h of PAGES) {
      await t.p.goto(base + h);
      await t.p.waitForSelector('main');
      await t.p.waitForTimeout(700);
      const r = await contrastFailures(t.p);
      checked += r.checked;
      worst = worst.concat(r.failures.map((f) => `${h} ${f}`));
    }
    ok(`contrast AA in ${theme} (${checked} text elements)`, worst.length === 0, worst.slice(0, 8).join(' || '));
    await t.ctx.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
