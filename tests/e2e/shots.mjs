// Screenshots of the main pages for visual review (not a pass/fail suite).
// node tests/e2e/shots.mjs <label> [width=1280] [theme]
// Writes tests/e2e/.shots/<label>/<page>.png
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base = process.env.E2E_BASE || 'http://localhost:4173/';
const [label = 'now', w = '1280', theme] = process.argv.slice(2);
const dir = fileURLToPath(new URL(`./.shots/${label}/`, import.meta.url));
await mkdir(dir, { recursive: true });
const PAGES = (process.env.SHOT_PAGES ?? 'home=#/,stacks=#/stacks,landing=#/story/a-christmas-carol,reader=#/story/small-garden-after-rain/1,atelier=#/atelier/what-the-dust-remembers,community=#/community,profile=#/author/wren')
  .split(',')
  .map((x) => x.split('='));
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: Number(w), height: 860 } });
await ctx.addInitScript((t) => {
  // Skip the first-visit entrance and keep the librarian quiet so pages are comparable.
  localStorage.setItem('kindly.entrance.v1', '1');
  if (t) {
    const p = JSON.parse(localStorage.getItem('kindly.prefs.v2') || '{}');
    localStorage.setItem('kindly.prefs.v2', JSON.stringify({ ...p, siteTheme: t }));
  }
}, theme ?? '');
const p = await ctx.newPage();
for (const [name, hash] of PAGES) {
  await p.goto(base + hash);
  await p.waitForSelector('main', { timeout: 15000 });
  await p.waitForTimeout(1300);
  await p.screenshot({ path: `${dir}${name}.png` });
}
await b.close();
console.log(`saved ${PAGES.length} screenshots to ${dir}`);
