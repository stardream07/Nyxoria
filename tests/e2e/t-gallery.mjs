// The Gallery: sharing fan art (alt text required), likes, comments kept apart from stories, reports,
// owner-only editing and removal, spoiler and mature veils, filters, drawing a piece, and phone layout.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const pic = fileURLToPath(new URL('../../src/assets/nyx/moth-spread.webp', import.meta.url));
const open = async (opts = {}) => {
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 }, ...opts });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  return { ctx, p };
};
const go = async (p, hash, sel = 'main h1') => {
  await p.goto(base + hash);
  await p.waitForSelector(sel);
  await p.waitForTimeout(450);
};
const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('kindly.social.v3') || '{}'));
const as = async (p, who) => {
  await p.evaluate((w) => {
    const d = JSON.parse(localStorage.getItem('kindly.social.v3'));
    d.current = w;
    localStorage.setItem('kindly.social.v3', JSON.stringify(d));
    localStorage.setItem('kindly.session.v1', JSON.stringify({ userId: w }));
  }, who);
  await p.reload();
  await p.waitForSelector('main h1');
};
const h1 = (p) => p.locator('main h1').first().textContent();
/** Fills and submits the share form. */
async function share(p, { title, alt = 'A pale moth with spread wings pinned on cream paper.', rating = 'General Audiences', spoiler = false, draw = false }) {
  await go(p, '#/gallery/new');
  if (draw) {
    await p.getByRole('button', { name: 'Draw it' }).click();
    await p.waitForSelector('dialog.drawpad[open]');
    const box = await p.locator('dialog.drawpad canvas').boundingBox();
    await p.mouse.move(box.x + 50, box.y + 50);
    await p.mouse.down();
    for (let i = 1; i < 10; i++) await p.mouse.move(box.x + 50 + i * 20, box.y + 50 + (i % 2) * 30);
    await p.mouse.up();
    await p.getByRole('button', { name: 'Use this drawing' }).click();
    await p.waitForFunction(() => !document.querySelector('dialog.drawpad'));
  } else await p.getByLabel('Upload a picture').setInputFiles(pic);
  await p.waitForSelector('.art-form__preview');
  await p.getByLabel('Title (required)').fill(title);
  await p.getByLabel('Picture description (required)').fill(alt);
  await p.locator('.rating-option', { hasText: rating }).click();
  await p.locator('.picker--warn .chip', { hasText: 'No warnings apply' }).click();
  await p.getByLabel('Search Fandoms').fill('Peter Pan');
  await p.locator('.picker .chip', { hasText: 'Peter Pan' }).first().click();
  if (spoiler) await p.getByLabel(/It shows a spoiler/).check();
  await p.getByLabel(/I made this/).check();
  await p.getByRole('button', { name: 'Hang it in the Gallery' }).click();
  await p.waitForFunction(() => /#\/art\/[^/]+$/.test(location.hash));
  await p.waitForSelector('.art-page h1');
  return decodeURIComponent(new URL(p.url()).hash.split('/')[2]);
}

try {
  const { ctx, p } = await open();
  await go(p, '#/');
  const nav = p.locator('.site-nav').getByRole('link', { name: 'Gallery' });
  ok('Gallery in the main nav', (await nav.count()) === 1);
  await nav.click();
  await p.waitForFunction(() => location.hash === '#/gallery');
  await p.waitForSelector('.gallery h1');
  ok('gallery page', (await p.locator('.gallery h1').textContent()) === 'The Gallery');
  ok('nav marks the gallery', (await nav.getAttribute('aria-current')) === 'page');

  // The form insists on a picture, a title, a real description, a rating, warnings and permission.
  await go(p, '#/gallery/new');
  await p.getByRole('button', { name: 'Hang it in the Gallery' }).click();
  const errs = await p.locator('.error-box li').allTextContents();
  ok('form lists what is missing', errs.length === 6, errs.join(' | '));
  ok('alt text is required', errs.some((e) => e.includes("readers who can't see it")));
  await p.getByLabel('Picture description (required)').fill('A moth');
  await p.getByRole('button', { name: 'Hang it in the Gallery' }).click();
  ok('a few words are not enough', (await p.locator('.error-box').innerText()).includes('at least 10 characters'));
  ok('nothing shared yet', ((await db(p)).art ?? []).length === 0);

  const id = await share(p, { title: 'Moth at the Window' });
  ok('shared piece opens', (await h1(p)) === 'Moth at the Window');
  ok('picture carries its description', (await p.locator('.art-page__frame img').getAttribute('alt')) === 'A pale moth with spread wings pinned on cream paper.');
  let d = await db(p);
  const art = d.art.find((a) => a.id === id);
  ok('saved to the profile', art?.ownerId === 'me' && art.image.startsWith('asset:') && art.fandoms.includes('Peter Pan'));
  ok('owner can edit and take down', (await p.locator('.art-page__info').getByRole('link', { name: 'Edit', exact: true }).count()) === 1 && (await p.getByRole('button', { name: 'Take down' }).count()) === 1);
  ok('owner cannot love their own piece', await p.getByRole('button', { name: /Love this/ }).isDisabled());

  await go(p, '#/gallery?from=readers', '.masonry');
  ok('card in the gallery', (await p.locator('.art-card').count()) === 1 && (await p.locator('.art-card__title').textContent()) === 'Moth at the Window');

  // Another reader: love, comment, report. No edit rights.
  await go(p, `#/art/${id}`);
  await as(p, 'wren');
  await p.waitForSelector('.art-page h1');
  ok('others see no edit controls', (await p.locator('.art-page__info').getByRole('link', { name: 'Edit', exact: true }).count()) === 0 && (await p.getByRole('button', { name: 'Take down' }).count()) === 0);
  await p.getByRole('button', { name: /Love this/ }).click();
  ok('love counted', (await p.getByRole('button', { name: /Loved/ }).getAttribute('aria-pressed')) === 'true' && (await p.getByRole('button', { name: /Loved/ }).innerText()).includes('(1)'));
  await p.getByLabel('Comment on this piece').fill('The wing veins are perfect.');
  await p.getByRole('button', { name: 'Post' }).click();
  ok('comment shows', (await p.locator('.art-page__comments .comment__text').first().textContent()) === 'The wing veins are perfect.');
  d = await db(p);
  const cm = d.comments.find((x) => x.text === 'The wing veins are perfect.');
  ok('art comments are kept apart from stories', cm?.storyId === `art:${id}` && cm.target.kind === 'art' && cm.chapterId === 'art');
  await go(p, `#/art/${id}/edit`);
  ok('edit page refuses others', (await h1(p)) === 'Only the artist can edit this');
  await go(p, `#/art/${id}`);
  await p.getByRole('button', { name: 'Report this piece' }).click();
  await p.getByLabel('Reason').selectOption('Spam');
  await p.getByRole('button', { name: 'Send report' }).click();
  ok('report filed', (await db(p)).reports.some((r) => r.kind === 'art' && r.targetId === id && r.reporterId === 'wren'));
  await go(p, '#/gallery', '.masonry');
  ok('reporter sees it veiled', (await p.locator('.masonry__item', { has: p.locator('.art-card__title', { hasText: 'Moth at the Window' }) }).locator('.art-veil').innerText()).includes('You reported this piece'));

  // Back as the artist: notifications, edits.
  await as(p, 'me');
  d = await db(p);
  ok('artist hears about the love', d.notifications.some((n) => n.userId === 'me' && n.kind === 'art' && n.text.includes('loved your fan art')));
  ok('artist hears about the comment', d.notifications.some((n) => n.userId === 'me' && n.kind === 'comment' && n.href.startsWith(`#/art/${id}`)));
  await go(p, `#/art/${id}/edit`);
  ok('edit form for the artist', (await h1(p)) === 'Edit your piece');
  await p.getByLabel('Title (required)').fill('Moth at the Nursery Window');
  await p.getByRole('button', { name: 'Save changes' }).click();
  await p.waitForSelector('.art-page h1');
  ok('edit saved', (await h1(p)) === 'Moth at the Nursery Window');

  // Veils: mature art asks first (unless the reader chose otherwise); spoilers always ask.
  const mature = await share(p, { title: 'After the Battle', rating: 'Mature' });
  const spoil = await share(p, { title: 'The Ending', spoiler: true });
  await go(p, '#/gallery', '.masonry');
  const card = (t) => p.locator('.masonry__item', { has: p.locator('.art-card__title', { hasText: t }) });
  ok('mature art veiled', (await card('After the Battle').locator('.art-veil').innerText()).includes('Rated Mature'));
  ok('veiled picture hides its description', (await card('After the Battle').locator('img').getAttribute('alt')) === '');
  ok('spoiler art veiled', (await card('The Ending').locator('.art-veil').innerText()).includes('Contains spoilers'));
  await card('After the Battle').getByRole('button', { name: 'Show artwork' }).click();
  ok('show artwork lifts the veil', (await card('After the Battle').locator('.art-veil').count()) === 0 && (await card('After the Battle').locator('img').getAttribute('alt')) !== '');
  ok('showing does not open the page', (await p.evaluate(() => location.hash)) === '#/gallery');
  await p.getByRole('button', { name: 'Comfort' }).click();
  await p.getByLabel('Show Mature and Explicit fan art without asking').check();
  await p.keyboard.press('Escape');
  await go(p, '#/gallery', '.masonry');
  ok('preference shows mature art', (await card('After the Battle').locator('.art-veil').count()) === 0);
  ok('spoilers still veiled', (await card('The Ending').locator('.art-veil').count()) === 1);
  void mature;
  void spoil;

  // Filters and order.
  await p.getByLabel('Search the gallery').fill('battle');
  ok('search narrows', (await p.locator('.art-card').count()) === 1);
  await p.getByLabel('Search the gallery').fill('');
  await p.getByRole('button', { name: 'Most loved' }).click();
  await p.waitForFunction(() => location.hash.includes('sort=loved'));
  await p.waitForTimeout(500);
  const order = await p.locator('.art-card__title').allTextContents();
  ok('most loved first', order[0] === 'Moth at the Nursery Window', order.join(' | '));
  await p.getByLabel('Fandom').selectOption('Peter Pan');
  await p.waitForFunction(() => location.hash.includes('fandom=Peter'));
  await p.waitForTimeout(500);
  ok('fandom filter', (await p.locator('.art-card').count()) === 3, String(await p.locator('.art-card').count()));

  // Drawing a piece instead of uploading.
  const drawn = await share(p, { title: 'Sketch of a Lantern', draw: true });
  ok('drawn piece shared', ((await db(p)).art.find((a) => a.id === drawn)?.image ?? '').startsWith('asset:'));

  // Taking a piece down removes its comments and likes.
  await go(p, `#/art/${id}`);
  await p.getByRole('button', { name: 'Take down' }).click();
  await p.waitForFunction(() => location.hash === '#/gallery');
  d = await db(p);
  ok('taken down', !d.art.some((a) => a.id === id));
  ok('its comments go with it', !d.comments.some((x) => x.storyId === `art:${id}`));
  ok('its likes go with it', !Object.values(d.library).some((l) => l.artLikes?.[id]));
  await go(p, `#/art/${id}`);
  ok('old link explains', (await h1(p)) === "That picture isn't here");
  await ctx.close();

  // Phones: no sideways scroll on the gallery, a piece, or the form.
  {
    const { ctx: m, p: q } = await open({ viewport: { width: 375, height: 760 } });
    for (const h of ['#/gallery', '#/gallery/new']) {
      await go(q, h);
      ok(`phone: ${h} fits`, (await q.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    }
    const one = await share(q, { title: 'Pocket Moth' });
    ok('phone: art page fits', (await q.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    await go(q, '#/gallery', '.masonry');
    ok('phone: gallery with art fits', (await q.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
    void one;
    await m.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
