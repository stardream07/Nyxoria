// Public-domain plates in the Gallery: bundled, credited with a Commons source, read-only, described,
// veiled when mature, and listed on the credits page.
import { chromium } from 'playwright';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const root = fileURLToPath(new URL('../../', import.meta.url));

try {
  // Every bundled plate file is in the catalogue, and every catalogue entry has a source and a licence.
  const files = (await readdir(`${root}src/assets/gallery`)).filter((f) => f.endsWith('.webp'));
  const catalog = await readFile(`${root}src/content/gallery/index.ts`, 'utf8');
  const missing = files.filter((f) => !catalog.includes(`assets/gallery/${f}`));
  ok('every plate file is catalogued', files.length >= 10 && missing.length === 0, `${files.length} files; missing ${missing.join(',')}`);
  ok('every plate cites Commons', (catalog.match(/page: C\(['"]File:/g) ?? []).length === files.length);
  ok('only PD or CC0 licences', !/license: '(?!Public domain|CC0 1\.0)/.test(catalog));

  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });

  await p.goto(base + '#/gallery');
  await p.waitForSelector('.masonry');
  await p.getByRole('group', { name: 'Made by' }).getByRole('button', { name: 'Old plates' }).click();
  await p.waitForFunction(() => location.hash.includes('from=plates'));
  await p.waitForTimeout(500);
  const cards = p.locator('.art-card');
  ok('plates hang in the gallery', (await cards.count()) === files.length, String(await cards.count()));
  ok('plates credit the artist and year', (await p.locator('.art-card__by').allTextContents()).every((t) => /, \d{4}$/.test(t)));
  // Pictures load and carry descriptions (unless veiled).
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(800);
  const imgs = await p.locator('.art-card img').evaluateAll((els) => els.map((i) => ({ w: i.naturalWidth, alt: i.alt, veiled: !!i.closest('.is-veiled') })));
  ok('every plate image loads', imgs.length === files.length && imgs.every((i) => i.w > 0), JSON.stringify(imgs.filter((i) => !i.w)));
  ok('every visible plate is described', imgs.every((i) => i.veiled || i.alt.length > 40));
  const usher = p.locator('.masonry__item', { has: p.locator('.art-card__title', { hasText: 'rending of her coffin' }) });
  ok('graphic plate veiled as Mature', (await usher.locator('.art-veil').innerText()).includes('Rated Mature'));

  // Readers' art only: plates leave.
  await p.getByRole('group', { name: 'Made by' }).getByRole('button', { name: 'Readers’ art' }).click();
  await p.waitForFunction(() => location.hash.includes('from=readers'));
  await p.waitForTimeout(400);
  ok('readers filter hides plates', (await p.locator('.art-card--plate').count()) === 0);

  // A plate's page: credit, source, no edit rights, love and comments work.
  await p.goto(base + '#/art/pd-leech-marley');
  await p.waitForSelector('.art-page h1');
  ok('plate page', (await p.locator('.art-page h1').textContent()) === 'Marley’s Ghost');
  ok('plate credited', (await p.locator('.art-page__by').textContent()).includes('John Leech, 1843'));
  const src = await p.locator('.art-credit a').getAttribute('href');
  ok('links to its Commons file page', src?.startsWith('https://commons.wikimedia.org/wiki/File:'), src);
  ok('says how it was changed', (await p.locator('.art-credit').innerText()).includes('cropped'));
  ok('links to the book it illustrates', (await p.locator('.art-page__info p a[href="#/story/a-christmas-carol"]').count()) === 1);
  ok('nobody can edit or take it down', (await p.locator('.art-page__info').getByRole('link', { name: 'Edit', exact: true }).count()) === 0 && (await p.getByRole('button', { name: 'Take down' }).count()) === 0);
  await p.getByRole('button', { name: /Love this/ }).click();
  ok('plates can be loved', (await p.getByRole('button', { name: /Loved/ }).innerText()).includes('(1)'));
  await p.getByLabel('Comment on this piece').fill('The candle flame is so blue.');
  await p.getByRole('button', { name: 'Post' }).click();
  ok('plates can be discussed', (await p.locator('.art-page__comments .comment__text').first().textContent()) === 'The candle flame is so blue.');
  const db = await p.evaluate(() => JSON.parse(localStorage.getItem('kindly.social.v3') || '{}'));
  ok('plates are never stored in a profile', !(db.art ?? []).some((a) => a.id.startsWith('pd-')));
  ok('love kept per profile', !!db.library.me.artLikes['pd-leech-marley']);

  // Credits page lists them.
  await p.goto(base + '#/credits');
  await p.waitForSelector('#credits-gallery');
  ok('credits list every plate', (await p.locator('#credits-gallery ~ .credit-list li, section:has(#credits-gallery) li').count()) === files.length);
  ok('credits say what changed per plate', (await p.locator('#credit-pd-crane-prince').innerText()).includes('as scanned') && (await p.locator('#credit-pd-leech-marley').innerText()).includes('cropped'));

  // Uncropped plates don't claim a crop; the Paget text-wrap corner is disclosed and sits on the card's paper.
  await p.goto(base + '#/art/pd-crane-prince');
  await p.waitForSelector('.art-page h1');
  await p.waitForTimeout(500);
  const crane = await p.locator('.art-credit').innerText();
  ok('uncropped plate says so', crane.includes('as scanned') && !crane.includes('cropped'), crane);
  await p.goto(base + '#/art/pd-paget-fire');
  await p.waitForSelector('.art-page h1');
  await p.waitForTimeout(500);
  ok('transparent corner disclosed', (await p.locator('.art-credit').innerText()).includes('made transparent'));
  await p.waitForFunction(() => document.querySelector('.art-page__frame')?.classList.contains('is-loaded'));
  ok('page frame keeps its parchment mat', await p.locator('.art-page__frame').evaluate((el) => getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)'));
  await p.goto(base + '#/gallery?from=plates&q=stood');
  await p.waitForTimeout(500);
  const card = p.locator('.masonry .art-frame').first();
  await card.scrollIntoViewIfNeeded();
  await p.waitForFunction(() => document.querySelector('.masonry .art-frame')?.classList.contains('is-loaded'));
  ok('loaded card drops its grey placeholder', await card.evaluate((el) => getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)'));
  await ctx.close();
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
