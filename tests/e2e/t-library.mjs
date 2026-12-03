// Public-domain library: catalog, shelf filter, story page source note, reader text, deep links, Atelier, comments.
import { chromium } from 'playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1360, height: 860 } });
await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
const p = await ctx.newPage();
const errors = [];
const watch = (pg) => {
  pg.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  pg.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
};
watch(p);
const count = (sel) => p.locator(sel).count();
const settle = () => p.waitForTimeout(450); // view transitions
try {
  await p.goto(base + '#/stacks');
  await p.waitForFunction(() => /of 15 volumes/.test(document.querySelector('.result-count')?.textContent ?? ''), null, { timeout: 15000 });
  ok('15 volumes after library loads', (await count('.shelf .volume')) === 15);
  ok('10 public-domain pills', (await count('.shelf .volume .pill--pd')) === 10);
  ok('pill shows year', (await p.locator('.volume', { hasText: 'A Christmas Carol' }).locator('.pill--pd').innerText()) === 'Public domain · 1843');
  ok('fan works sort first (updated)', (await p.locator('.shelf .volume .volume__title').first().innerText()) !== 'A Christmas Carol' && !(await p.locator('.shelf .volume').first().locator('.pill--pd').count()));

  await p.getByRole('group', { name: 'Shelf' }).getByRole('button', { name: 'Public-domain books' }).click();
  ok('shelf: public-domain only', (await count('.shelf .volume')) === 10);
  ok('shelf in URL', (await p.evaluate(() => location.hash)).includes('shelf=classic'));
  ok('shelf active chip', (await count('.active-chip:has-text("Public-domain books")')) === 1);
  await p.getByRole('group', { name: 'Shelf' }).getByRole('button', { name: 'Fan works' }).click();
  ok('shelf: fan works only', (await count('.shelf .volume')) === 5 && (await count('.shelf .volume .pill--pd')) === 0);
  await p.getByRole('group', { name: 'Shelf' }).getByRole('button', { name: 'Everything' }).click();
  await p.locator('.stacks-head').getByRole('button', { name: 'Public-domain books' }).click();
  ok('hero button opens the shelf', (await count('.shelf .volume')) === 10);
  await p.getByLabel('Search in').selectOption('author');
  await p.getByLabel('Search', { exact: true }).fill('poe');
  ok('search by classic author', (await count('.shelf .volume')) === 2);

  // Story page: source note, preface, chapters, stats
  await p.goto(base + '#/story/a-christmas-carol');
  await p.waitForSelector('.lp-title h1');
  await settle();
  ok('landing title', (await p.locator('.lp-title h1').innerText()) === 'A Christmas Carol');
  ok('landing author', (await p.locator('.lp-title p').innerText()) === 'by Charles Dickens');
  ok('preface heading', (await p.locator('.lp-note h2').innerText()) === 'Preface');
  ok('preface text keeps line breaks', (await p.locator('.lp-note p').innerText()).includes('Their faithful Friend and Servant,\n\nC. D.'));
  const src = p.locator('.pd-note a');
  ok('source link', (await src.getAttribute('href')) === 'https://standardebooks.org/ebooks/charles-dickens/a-christmas-carol');
  ok('source note text', (await p.locator('.pd-note').innerText()).includes('First published in Chapman & Hall, London, 19 December 1843'));
  ok('stats show first published', (await p.locator('.meta').first().innerText()).includes('first published 1843'));
  ok('5 staves listed', (await count('.lp-chapters li')) === 5 && (await p.locator('.lp-chapters__t').first().innerText()) === 'Stave I: Marley’s Ghost');
  ok('owner moderation tab (curator)', (await p.getByRole('tab', { name: 'Moderation' }).count()) === 1);

  // Reader: Dickens text, chapter override palette in Stave V
  await p.goto(base + '#/story/a-christmas-carol/1');
  await p.waitForSelector('.room .cv-text p');
  await settle();
  ok('reader first paragraph', (await p.locator('.room .cv-text p').first().innerText()).startsWith('Marley was dead, to begin with.'));
  ok('snow effect', (await p.locator('.room .fx.is-active').getAttribute('data-effect')) === 'snow');
  await p.goto(base + '#/story/a-christmas-carol/5');
  await p.waitForSelector('.room .cv-text p');
  await settle();
  ok('Stave V chapter palette', (await p.locator('.room .cv').first().evaluate((el) => el.style.getPropertyValue('--t-bg'))) === '#f6f3ea');

  // Usher: poem kept with line breaks and indentation; author's footnote under "Notes"
  await p.goto(base + '#/story/the-fall-of-the-house-of-usher/1');
  await p.waitForSelector('.room .cv-text p');
  await settle();
  const poem = await p.locator('.room .cv-text p', { hasText: 'In the greenest of our valleys' }).innerText();
  ok('verse line breaks + indent', poem.startsWith('In the greenest of our valleys,\n    By good angels tenanted,'), JSON.stringify(poem.slice(0, 60)));
  ok('notes heading', (await p.locator('.cv-note h3').innerText()) === 'Notes');
  ok('footnote text', (await p.locator('.cv-note p').innerText()).startsWith('* Watson, Dr. Percival'));
  ok('footnote marker in text', (await count('.room .cv-text p:has-text("for other men*")')) === 1);

  // Alice: the Mouse's tale keeps its shape
  await p.goto(base + '#/story/alices-adventures-in-wonderland/3');
  await p.waitForSelector('.room .cv-text p');
  await settle();
  const tale = await p.locator('.room .cv-text p', { hasText: 'Fury said to' }).innerText();
  ok('mouse tale shape', tale.startsWith('“Fury said to\n    a mouse, That\n        he met'), JSON.stringify(tale.slice(0, 50)));

  // Passage comment on a public-domain book
  await p.goto(base + '#/story/the-gift-of-the-magi/1');
  await p.waitForSelector('.room .cv-para[data-para="0"]');
  await settle();
  await p.locator('.room .cv-para[data-para="0"]').hover();
  await p.waitForTimeout(300);
  await p.locator('.room .cv-para[data-para="0"] .cv-note-btn').click();
  await p.locator('.para-panel textarea').last().fill('Eighty-seven cents is such a precise kind of despair.');
  await p.locator('.para-panel').getByRole('button', { name: 'Post' }).last().click();
  ok('passage comment on classic', (await p.locator('.room .cv-para[data-para="0"] .cv-note-btn__n').innerText()) === '1');
  await p.reload();
  await p.waitForSelector('.room .cv-para[data-para="0"] .cv-note-btn__n', { timeout: 10000 });
  ok('comment persists after reload', (await p.locator('.room .cv-para[data-para="0"] .cv-note-btn__n').innerText()) === '1');

  // Fandom page and Atelier shelf
  await p.goto(base + '#/fandom/Tales%20of%20Edgar%20Allan%20Poe');
  await p.waitForSelector('.fandom-page__head');
  await settle();
  ok('fandom description', (await p.locator('.fandom-page__head').innerText()).includes("Poe's tales of terror"));
  ok('fandom lists both Poe tales', (await count('main .book-row li')) === 2);
  await p.goto(base + '#/atelier');
  await p.waitForSelector('.atelier-home h1');
  await settle();
  ok('Atelier library shelf', (await count('.atelier-home h2:has-text("Public-domain library") + .book-row li')) === 10);
  await p.goto(base + '#/atelier/jekyll-and-hyde');
  await p.waitForSelector('.atelier__stage');
  ok('Atelier opens a classic', (await p.locator('.atelier__stage').innerText()).includes('Strange Case of Dr Jekyll and Mr Hyde'));

  // Cold deep links: a fresh tab must wait for the library instead of saying "not found"
  for (const [hash, sel, expect] of [
    ['#/story/jekyll-and-hyde/10', '.room .cv-title', 'Henry Jekyll’s Full Statement of the Case'],
    ['#/story/the-monkeys-paw', '.lp-title h1', 'The Monkey’s Paw'],
  ]) {
    const q = await ctx.newPage();
    watch(q);
    let sawNotFound = false;
    q.on('framenavigated', () => {});
    await q.goto(base + hash);
    const poll = setInterval(async () => { try { if (await q.locator('h1:has-text("Story not found")').count()) sawNotFound = true; } catch {} }, 30);
    await q.waitForSelector(sel, { timeout: 15000 });
    clearInterval(poll);
    ok(`cold deep link ${hash}`, (await q.locator(sel).innerText()).includes(expect) && !sawNotFound);
    await q.close();
  }
  // Unknown ids still say "not found" once the library is in
  await p.goto(base + '#/story/no-such-book');
  await p.waitForSelector('h1:has-text("Story not found")', { timeout: 15000 });
  ok('unknown story still not found', true);
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
