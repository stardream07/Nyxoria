// Automated accessibility checks (axe-core, WCAG 2 A and AA rules) on Nyxoria's main pages in both lighting modes.
// Colour contrast is checked separately and more strictly in t-theme, so axe's contrast rule is left to that suite.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const PAGES = [
  '#/',
  '#/stacks',
  '#/story/angel-lantern-room',
  '#/story/angel-lantern-room/1',
  '#/fandoms',
  '#/fandom/Haikyuu!!',
  '#/gallery',
  '#/art/pd-crane-prince',
  '#/gallery/new',
  '#/babel',
  '#/babel/lx-gege',
  '#/babel/new',
  '#/write/new',
  '#/atelier/dreams',
  '#/community',
  '#/author/wren',
  '#/library',
  '#/notifications',
  '#/credits',
  '#/signin',
  '#/signup',
  '#/stats',
  '#/story/angel-lantern-room/all',
];

try {
  for (const theme of ['twilight', 'daylight']) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript((t) => {
      (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}'));
      localStorage.setItem('kindly.prefs.v2', JSON.stringify({ siteTheme: t, librarian: false }));
    }, theme);
    const p = await ctx.newPage();
    const found = [];
    for (const h of PAGES) {
      await p.goto(base + h);
      await p.waitForSelector('main');
      await p.waitForTimeout(700);
      const { violations } = await new AxeBuilder({ page: p })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .disableRules(['color-contrast'])
        .analyze();
      for (const v of violations) found.push(`${h} ${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
    }
    ok(`axe: no WCAG A/AA violations in ${theme} (${PAGES.length} pages)`, found.length === 0, found.slice(0, 6).join(' || '));
    await ctx.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
console.log(R.join('\n'));
await b.close();
