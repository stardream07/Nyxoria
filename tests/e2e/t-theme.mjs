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
  await ctx.addInitScript(() => { if (!sessionStorage.getItem('t-entrance')) localStorage.setItem('kindly.entrance.v1', '1'); });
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
  await ctx.close();
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
