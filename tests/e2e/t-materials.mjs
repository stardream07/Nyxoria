// Materials kit: every bundled image is credited, icons replaced the emoji, icon-only controls have names.
import { chromium } from 'playwright';
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
const go = async (h, sel = 'main') => { await p.goto(base + h); await p.waitForSelector(sel); await p.waitForTimeout(500); };
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u;
// Buttons and links whose only content is an icon must carry a name.
const unnamed = () =>
  p.evaluate(() =>
    [...document.querySelectorAll('button, a[href], [role="button"], summary')]
      .filter((el) => el.checkVisibility?.() && !el.closest('[aria-hidden="true"]'))
      .filter((el) => {
        if ((el.textContent ?? '').trim()) return false;
        if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title')) return false;
        if (el.querySelector('img[alt]:not([alt=""]), svg[aria-label], svg title')) return false;
        return true;
      })
      .map((el) => el.outerHTML.slice(0, 90)),
  );
try {
  const dir = fileURLToPath(new URL('../../src/assets/nyx/', import.meta.url));
  const files = (await readdir(dir)).filter((f) => f.endsWith('.webp')).map((f) => f.replace(/\.webp$/, ''));
  await go('#/credits', '.credit-grid');
  ok('credits page reachable from the footer', (await p.locator('.site-footer a', { hasText: 'Credits and sources' }).count()) === 1);
  const listed = await p.locator('.credit-grid > li').evaluateAll((els) => els.map((e) => e.id.replace(/^credit-/, '')));
  const missing = files.filter((f) => !listed.includes(f));
  ok(`all ${files.length} bundled images are credited`, missing.length === 0, missing.join(', '));
  const cards = await p.locator('.credit-card').evaluateAll((els) => els.map((e) => ({ lic: /Public domain|CC0 1\.0/.test(e.textContent), src: !!e.querySelector('a[href*="commons.wikimedia.org"]'), alt: (e.querySelector('img')?.alt ?? '').length > 10 })));
  ok('each image shows its licence', cards.every((c) => c.lic));
  ok('each image links its source file', cards.every((c) => c.src));
  ok('each image has alt text', cards.every((c) => c.alt));
  ok('fonts listed with licence', (await p.locator('#credits-fonts ~ ul li, section:has(#credits-fonts) li').count()) >= 8 && (await p.locator('a', { hasText: 'SIL Open Font License' }).count()) === 1);
  ok('public-domain books listed', (await p.locator('section:has(#credits-texts) li').count()) === 10);

  await go('#/', 'main h1');
  ok('header has no emoji', !EMOJI.test(await p.locator('.site-header').innerText()));
  // Search, inbox, notifications and comfort are all line icons.
  ok('header icons are SVG', (await p.locator('.site-header .icon-link svg.icon').count()) === 4);
  for (const h of ['#/', '#/story/angel-lantern-room', '#/story/small-garden-after-rain/1', '#/community', '#/atelier/what-the-dust-remembers']) {
    await go(h);
    const bad = await unnamed();
    ok(`icon-only controls are named on ${h}`, bad.length === 0, bad.slice(0, 3).join(' || '));
  }
  await go('#/story/angel-lantern-room', '.reactions');
  ok('reactions use line icons', (await p.locator('.reactions .reaction svg.icon').count()) === 5 && !EMOJI.test(await p.locator('.reactions').innerText()));
  await go('#/story/small-garden-after-rain/1', '.dock');
  ok('reader dock has no emoji', !EMOJI.test(await p.locator('.dock').innerText()));
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | ') + ` | at ${p.url()} | main: ${(await p.locator('main').first().innerText().catch(() => '?')).slice(0, 120)}`);
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
