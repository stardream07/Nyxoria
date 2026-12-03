// Layout checks: the passage comment panel opens in place, and the mobile drawer opens and stays open.
import { chromium } from 'playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1360, height: 900 } });
await p.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
const errors = [];
p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
try {
  await p.goto(base + '#/story/angel-lantern-room/2');
  await p.waitForSelector('.room .cv-title:has-text("The Window")');
  await p.waitForTimeout(800);
  if (await p.locator('.cv-veil').count()) await p.getByRole('button', { name: 'Lift the veil' }).click();
  await p.locator('.room .cv-para[data-para="4"] .cv-note-btn').click();
  await p.waitForTimeout(300);
  ok('passage panel opens under its paragraph', await p.locator('.room .cv-para[data-para="4"] .para-panel').isVisible());

  await p.setViewportSize({ width: 375, height: 760 });
  await p.goto(base);
  await p.waitForSelector('main h1');
  await p.waitForTimeout(450);
  await p.locator('.drawer-btn').click();
  await p.waitForTimeout(100);
  ok('drawer opens', (await p.locator('.drawer').count()) === 1 && (await p.locator('.drawer-btn').getAttribute('aria-expanded')) === 'true');
  await p.waitForTimeout(600);
  ok('drawer stays open', (await p.locator('.drawer').count()) === 1);
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
