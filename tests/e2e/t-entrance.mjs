// The doorway entrance: plays once on the Threshold, skippable, a fade under reduced motion, never on deep links.
import { chromium } from 'playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const open = async (opts = {}) => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  return { ctx, p };
};
const gone = (p, ms) => p.waitForFunction(() => !document.querySelector('.entrance'), null, { timeout: ms }).then(() => true, () => false);
const focusOnMain = (p) => p.waitForFunction(() => document.activeElement?.id === 'main', null, { timeout: 1500 }).then(() => true, () => false);

try {
  // First visit: the door appears, the page behind is inert, then it opens and hands focus to the page.
  {
    const { ctx, p } = await open();
    await p.goto(base);
    await p.waitForSelector('.entrance', { timeout: 3000 });
    ok('door shows on first visit', await p.locator('.entrance__door--l').isVisible());
    ok('dialog is labelled', (await p.locator('.entrance').getAttribute('aria-label')) === 'Entering Nyxoria');
    ok('page behind is inert', await p.evaluate(() => document.getElementById('root')?.hasAttribute('inert')));
    ok('skip button has focus', await p.evaluate(() => document.activeElement?.classList.contains('entrance__skip')));
    ok('librarian waits for the door', (await p.locator('.librarian').count()) === 0);
    const t0 = Date.now();
    ok('door finishes within 3.5 s', await gone(p, 3500), `${Date.now() - t0} ms`);
    ok('page released', !(await p.evaluate(() => document.getElementById('root')?.hasAttribute('inert'))));
    ok('focus lands on main', await focusOnMain(p));
    ok('remembered', (await p.evaluate(() => localStorage.getItem('kindly.entrance.v1'))) === '1');
    await p.reload();
    await p.waitForSelector('main h1');
    await p.waitForTimeout(600);
    ok('reload does not replay', (await p.locator('.entrance').count()) === 0);

    // Replay from the Comfort menu.
    await p.getByRole('button', { name: 'Comfort' }).click();
    await p.locator('.comfort__replay').click();
    await p.waitForSelector('.entrance', { timeout: 1500 });
    ok('replay button plays it', (await p.locator('.entrance').count()) === 1);
    await p.keyboard.press('Escape');
    ok('Escape skips at once', await gone(p, 400));
    ok('focus on main after skip', await focusOnMain(p));

    // "Every visit" plays again after a reload.
    if (!(await p.getByRole('group', { name: 'Entrance' }).isVisible())) await p.getByRole('button', { name: 'Comfort' }).click();
    await p.getByRole('group', { name: 'Entrance' }).getByRole('button', { name: 'Every visit' }).click();
    await p.reload();
    await p.waitForSelector('.entrance', { timeout: 3000 }).catch(() => {});
    ok('"Every visit" replays on reload', (await p.locator('.entrance').count()) === 1);
    await p.getByRole('button', { name: 'Skip the entrance' }).click();
    ok('Skip button ends it', await gone(p, 400));
    ok('header usable after skip', await p.getByRole('button', { name: 'Comfort' }).isEnabled());

    // "Never" stops it, even with the seen flag cleared.
    await p.evaluate(() => {
      const k = 'kindly.prefs.v2';
      const v = JSON.parse(localStorage.getItem(k) || '{}');
      localStorage.setItem(k, JSON.stringify({ ...v, entrance: 'never' }));
      localStorage.removeItem('kindly.entrance.v1');
    });
    await p.reload();
    await p.waitForSelector('main h1');
    await p.waitForTimeout(600);
    ok('"Never" means never', (await p.locator('.entrance').count()) === 0);
    await ctx.close();
  }

  // Reduced motion: a short fade, no swinging doors.
  {
    const { ctx, p } = await open({ reducedMotion: 'reduce' });
    await p.goto(base);
    await p.waitForSelector('.entrance', { timeout: 3000 });
    ok('reduced motion uses the still version', (await p.locator('.entrance--still').count()) === 1);
    const doorMoves = await p.evaluate(() => document.querySelector('.entrance__door--l')?.getAnimations().length ?? 0);
    ok('doors do not move', doorMoves === 0, String(doorMoves));
    const t0 = Date.now();
    ok('fade finishes within 1 s', await gone(p, 1000), `${Date.now() - t0} ms`);
    ok('focus lands on main (reduced)', await focusOnMain(p));
    await ctx.close();
  }

  // A first visit through a deep link goes straight to the story; the door waits for the Threshold.
  {
    const { ctx, p } = await open();
    await p.goto(base + '#/story/angel-lantern-room');
    await p.waitForSelector('main h1');
    await p.waitForTimeout(600);
    ok('deep link shows no door', (await p.locator('.entrance').count()) === 0);
    ok('deep link does not mark it seen', (await p.evaluate(() => localStorage.getItem('kindly.entrance.v1'))) === null);
    await ctx.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
