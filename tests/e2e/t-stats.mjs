// Writer statistics (from the problem statement: hits per chapter, "entire work" counted separately, how many
// finished, downloads): chapter hits count, entire-work views count apart, downloads produce a real file and count,
// the stats page lists only the writer's works with the right numbers and says demo readers are included.
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const SID = 'angel-lantern-room';
const open = async (who) => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript((w) => {
    localStorage.setItem('kindly.entrance.v1', '1');
    if (!localStorage.getItem('kindly.session.v1')) localStorage.setItem('kindly.session.v1', JSON.stringify({ userId: w }));
  }, who);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  return { ctx, p };
};
const go = async (p, h) => { await p.goto(base + h); await p.waitForTimeout(600); };
const row = (p, title) => p.locator('.stats__table tbody tr', { hasText: title });
const cell = async (p, title, col) => {
  const heads = await p.locator('.stats__table thead th').allTextContents();
  const i = heads.indexOf(col);
  return (await row(p, title).locator('th, td').nth(i).textContent()).trim();
};
const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('kindly.social.v3') || '{}'));

try {
  // ---- Wren's statistics, before anything happens on this device.
  {
    const { ctx, p } = await open('wren');
    await go(p, '#/stats');
    await p.waitForSelector('.stats__table');
    ok('stats page', (await p.locator('main h1').textContent()) === 'Your statistics');
    ok('only the writer’s own works', (await p.locator('.stats__table tbody tr').count()) === 1 && (await row(p, 'The Angel in the Lantern Room').count()) === 1);
    ok('says demo readers are included', (await p.locator('.stats__demo').innerText()).includes('demo readers'));
    const hits0 = Number(await cell(p, 'The Angel in the Lantern Room', 'Hits'));
    const full0 = Number(await cell(p, 'The Angel in the Lantern Room', 'Entire work views'));
    const dl0 = Number(await cell(p, 'The Angel in the Lantern Room', 'Downloads'));
    const bars = p.locator('.reach__row');
    ok('one bar per chapter', (await bars.count()) === 2);
    const r1 = Number((await bars.nth(0).locator('.reach__n').textContent()).match(/^(\d+)/)[1]);
    const r2 = Number((await bars.nth(1).locator('.reach__n').textContent()).match(/^(\d+)/)[1]);
    ok('drop-off between chapters shown', r2 < r1 && (await p.locator('.reach figcaption, figcaption').first().innerText()).includes(`${r1 - r2} stopped after chapter 1`));
    await p.locator('.user-menu__btn').click();
    ok('profile menu links to statistics', (await p.locator('.site-tools .user-menu__links a[href="#/stats"]').count()) === 1);
    await p.keyboard.press('Escape');

    // Read chapter 2 twice: chapter hits go up by 2, and chapter 2's hits by 2.
    const ch2Hits = async () => Number((await p.locator('.reach__row').nth(1).locator('.reach__n').textContent()).match(/(\d+) hits/)[1]);
    const before2 = await ch2Hits();
    await go(p, `#/story/${SID}/2`);
    await p.waitForSelector('.cv-text p');
    await go(p, `#/story/${SID}`);
    await go(p, `#/story/${SID}/2`);
    await p.waitForSelector('.cv-text p');
    await go(p, '#/stats');
    await p.waitForSelector('.stats__table');
    ok('chapter hits counted', (await ch2Hits()) === before2 + 2 && Number(await cell(p, 'The Angel in the Lantern Room', 'Hits')) === hits0 + 2);
    ok('stored per chapter', (await db(p)).library.wren.chapterHits[SID].c2 === 2);

    // The entire work on one page counts separately.
    await go(p, `#/story/${SID}/all`);
    await p.waitForSelector('.room-full__chapter');
    ok('entire work shows every chapter', (await p.locator('.room-full__chapter').count()) === 2 && (await p.locator('.room-full__chapter .cv-title').allTextContents()).join('|') === 'Offerings|The Window');
    await go(p, '#/stats');
    await p.waitForSelector('.stats__table');
    ok('entire-work views counted apart', Number(await cell(p, 'The Angel in the Lantern Room', 'Entire work views')) === full0 + 1 && (await ch2Hits()) === before2 + 2);

    // Download: a real HTML file with the work in it, and the count goes up.
    await go(p, `#/story/${SID}`);
    await p.waitForSelector('.room-begin');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download (HTML)' }).click()]);
    const file = await readFile(await dl.path(), 'utf8');
    ok('download is a named HTML file', dl.suggestedFilename() === 'The-Angel-in-the-Lantern-Room.html');
    ok('download holds the work', file.includes('<title>The Angel in the Lantern Room by Wren Lantern</title>') && file.includes('<h2>The Window</h2>') && file.includes('Downloaded from Nyxoria'));
    ok('no raw markup from the text', !/<script/i.test(file));
    await go(p, '#/stats');
    await p.waitForSelector('.stats__table');
    ok('download counted', Number(await cell(p, 'The Angel in the Lantern Room', 'Downloads')) === dl0 + 1);
    await ctx.close();
  }

  // ---- A reader who finishes the work shows up in "Finished".
  {
    const { ctx, p } = await open('judge');
    await go(p, '#/stats');
    ok('a reader with no works sees an empty ledger', (await p.locator('main').innerText()).includes('No works yet'));
    await go(p, `#/story/${SID}/1`);
    await p.waitForSelector('.cv-text p');
    await p.evaluate((sid) => {
      const d = JSON.parse(localStorage.getItem('kindly.social.v3'));
      d.library.judge.progress[sid] = { chapterId: 'c2', pct: 1, done: ['c1', 'c2'], at: Date.now() };
      localStorage.setItem('kindly.social.v3', JSON.stringify(d));
      localStorage.setItem('kindly.session.v1', JSON.stringify({ userId: 'wren' }));
    }, SID);
    await p.reload();
    await go(p, '#/stats');
    await p.waitForSelector('.stats__table');
    const fin = await cell(p, 'The Angel in the Lantern Room', 'Finished');
    ok('finished readers counted', /^23 of/.test(fin), fin);
    await ctx.close();
  }

  // ---- Guests are asked to sign in for statistics.
  {
    const { ctx, p } = await open(null);
    await go(p, '#/stats');
    ok('guests are gated', (await p.locator('main h1').textContent()) === 'Sign in to see your statistics');
    await ctx.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
