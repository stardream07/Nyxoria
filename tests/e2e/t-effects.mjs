// Writer-made effects: the Effect maker in the Atelier, saved effects, picture sprites, the reader canvas,
// the 400-particle cap, reduced motion, and mood shifts that end at a chosen paragraph.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const SID = 'small-garden-after-rain';
const sprite = fileURLToPath(new URL('../../src/assets/nyx/moth-small.webp', import.meta.url));
const open = async (opts = {}) => {
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 }, ...opts });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  return { ctx, p };
};
const store = (p, key) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), key);
const theme = async (p) => (await store(p, 'kindly.appearance.v1'))[SID]?.theme ?? {};
const design = async (p) => (await store(p, 'kindly.design.v1'))[SID] ?? {};
const atelier = async (p) => {
  await p.goto(base + `#/atelier/${SID}`);
  await p.waitForSelector('.atelier__rail');
  await p.getByRole('button', { name: 'Palette and type' }).click();
  await p.getByRole('group', { name: 'Preview' }).getByRole('button', { name: 'Chapter' }).click();
  await p.waitForSelector('.atelier__stage .cv');
};

try {
  const { ctx, p } = await open();
  await atelier(p);

  // AI never offers writer-made effects, but writers can pick "My own effect".
  const effects = await p.getByLabel('Animated effect').locator('option').allTextContents();
  ok('"My own effect" is offered', effects.includes('My own effect'));
  await p.getByLabel('Animated effect').selectOption('custom');
  await p.waitForSelector('.fx-maker');
  ok('Effect maker opens', await p.locator('.fx-maker').isVisible());
  ok('maker has a live preview', (await p.locator('.fx-maker__preview canvas[data-effect="custom"]').count()) === 1);
  let t = await theme(p);
  ok('custom effect saved with defaults', t.effect === 'custom' && t.customFx?.shape === 'petal' && t.customFx?.motion === 'fall', JSON.stringify(t.customFx));
  ok('Atelier preview runs it', (await p.locator('.atelier__stage canvas.fx[data-effect="custom"]').count()) === 1);

  // Shape, motion and sliders.
  await p.getByLabel('Particle shape').selectOption('moth');
  await p.getByLabel('Particle motion').selectOption('rise');
  await p.getByRole('slider', { name: 'Speed', exact: true }).fill('2');
  await p.getByRole('slider', { name: 'Wind', exact: true }).fill('-0.5');
  await p.getByRole('slider', { name: 'Glow', exact: true }).fill('0.6');
  t = await theme(p);
  ok('shape and motion saved', t.customFx.shape === 'moth' && t.customFx.motion === 'rise');
  ok('sliders saved', t.customFx.speed === 2 && t.customFx.wind === -0.5 && t.customFx.glow === 0.6, JSON.stringify(t.customFx));
  ok('wind label reads as words', (await p.locator('.fx-maker').innerText()).includes('50% to the left'));

  // Colours: up to three.
  await p.getByRole('button', { name: 'Add a colour' }).click();
  await p.getByLabel('Effect colour 2').fill('#3366ff');
  await p.getByRole('button', { name: 'Add a colour' }).click();
  ok('no more than three colours', (await p.getByRole('button', { name: 'Add a colour' }).count()) === 0);
  t = await theme(p);
  ok('colours saved', t.customFx.colors.length === 3 && t.customFx.colors[1] === '#3366ff', JSON.stringify(t.customFx.colors));
  await p.getByRole('button', { name: 'Remove colour 3' }).click();
  ok('colour removed', (await theme(p)).customFx.colors.length === 2);

  // Particle cap: the densest, biggest setting still stays within 400.
  await p.getByRole('slider', { name: 'Amount', exact: true }).fill('1');
  await p.waitForTimeout(300);
  const counts = await p.locator('canvas.fx[data-effect="custom"]').evaluateAll((els) => els.map((e) => Number(e.dataset.count || 0)));
  ok('particle cap respected', counts.length > 0 && counts.every((n) => n > 0 && n <= 400), counts.join(','));

  // Starters are only settings.
  await p.getByRole('button', { name: 'Autumn leaves' }).click();
  t = await theme(p);
  ok('starter applies', t.customFx.shape === 'leaf' && t.customFx.motion === 'drift' && t.customFx.colors.length === 3);

  // Save by name, then reuse.
  await p.getByLabel('Name').fill('Garden leaves');
  await p.getByRole('button', { name: 'Save effect' }).click();
  let d = await design(p);
  ok('effect saved to the story', d.effects?.length === 1 && d.effects[0].name === 'Garden leaves' && d.effects[0].fx.shape === 'leaf');
  await p.getByRole('button', { name: 'Night moths' }).click();
  ok('starter changed the look', (await theme(p)).customFx.shape === 'moth');
  await p.getByRole('button', { name: 'Use Garden leaves' }).click();
  ok('saved effect reused', (await theme(p)).customFx.shape === 'leaf');
  await p.getByLabel('Name').fill('garden leaves');
  await p.getByRole('button', { name: 'Save effect' }).click();
  d = await design(p);
  ok('same name updates instead of duplicating', d.effects.length === 1);

  // A picture sprite.
  await p.getByLabel('Upload a particle picture').setInputFiles(sprite);
  await p.waitForFunction(() => {
    const a = JSON.parse(localStorage.getItem('kindly.appearance.v1') || '{}')['small-garden-after-rain'];
    return a?.theme?.customFx?.image?.startsWith('asset:');
  }, null, { timeout: 8000 });
  t = await theme(p);
  ok('picture becomes the shape', t.customFx.shape === 'image' && t.customFx.image.startsWith('asset:'));
  ok('picture thumbnail shown', await p.locator('.fx-maker__sprite').waitFor({ timeout: 5000 }).then(() => true, () => false));
  const loaded = await p.waitForFunction(() => document.querySelector('.fx-maker__preview canvas')?.dataset.sprite === 'loaded', null, { timeout: 8000 }).then(() => true, () => false);
  ok('sprite loads into the canvas', loaded);
  await p.getByLabel('Colour the picture with the effect colours').check();
  ok('tint saved', (await theme(p)).customFx.tint === true);

  // Persistence and the Reading Room.
  await p.reload();
  await p.waitForSelector('.atelier__rail');
  ok('custom effect survives reload', (await theme(p)).customFx.shape === 'image');
  await p.goto(base + `#/story/${SID}/1`);
  await p.waitForSelector('.room .cv-title');
  await p.waitForTimeout(800);
  const reader = p.locator('.room canvas.fx[data-effect="custom"]');
  ok('reader shows the custom effect', (await reader.count()) === 1 && (await reader.getAttribute('class')).includes('is-active'));
  const rc = Number(await reader.getAttribute('data-count'));
  ok('reader respects the cap', rc > 0 && rc <= 400, String(rc));
  const sprited = await p.waitForFunction(() => document.querySelector('.room canvas.fx[data-effect="custom"]')?.dataset.sprite === 'loaded', null, { timeout: 8000 }).then(() => true, () => false);
  ok('reader loads the sprite', sprited);

  // Distraction-free reading drops it, like every other effect.
  await p.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('kindly.prefs.v2') || '{}');
    localStorage.setItem('kindly.prefs.v2', JSON.stringify({ ...v, mode: 'focus' }));
  });
  await p.reload();
  await p.waitForSelector('.room .cv-title');
  await p.waitForTimeout(500);
  ok('distraction-free: no custom canvas', (await p.locator('canvas.fx').count()) === 0);
  await p.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('kindly.prefs.v2') || '{}');
    localStorage.setItem('kindly.prefs.v2', JSON.stringify({ ...v, mode: 'immersive' }));
  });

  // A mood shift with a custom effect that ends after paragraph 2, then the story's petals return.
  await p.evaluate((sid) => {
    const all = JSON.parse(localStorage.getItem('kindly.design.v1') || '{}');
    const d = all[sid];
    d.layers = [
      ...(d.layers || []).filter((l) => l.id !== 'ly-until'),
      {
        id: 'ly-until', chapterId: 'c1', anchor: 0, anchorText: '', endAnchor: 1, kind: 'mood', trigger: 'reach', target: 'paragraph', approved: true, source: 'author',
        mood: { effect: 'custom', effectColor: '#ff3355', effectIntensity: 1, customFx: { shape: 'star', motion: 'twinkle', colors: ['#ff3355'] } },
      },
    ];
    all[sid] = d;
    localStorage.setItem('kindly.design.v1', JSON.stringify(all));
    const a = JSON.parse(localStorage.getItem('kindly.appearance.v1') || '{}');
    a[sid].theme.effect = 'petals';
    localStorage.setItem('kindly.appearance.v1', JSON.stringify(a));
  }, SID);
  await p.reload();
  await p.waitForSelector('.room .cv-para[data-para="4"]');
  await p.waitForTimeout(600);
  const activeFx = () => p.locator('.room canvas.fx.is-active').getAttribute('data-effect');
  ok('mood effect plays from its paragraph', (await activeFx()) === 'custom');
  await p.locator('.room .cv-para[data-para="4"]').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.3));
  const back = await p.waitForFunction(() => document.querySelector('.room canvas.fx.is-active')?.dataset.effect === 'petals', null, { timeout: 4000 }).then(() => true, () => false);
  ok('earlier look returns after the chosen paragraph', back);
  await ctx.close();

  // Reduced motion: no canvases in the reader; the maker explains instead of animating.
  {
    const { ctx: r, p: q } = await open({ reducedMotion: 'reduce' });
    await atelier(q);
    await q.getByLabel('Animated effect').selectOption('custom');
    await q.waitForSelector('.fx-maker');
    ok('reduced motion: maker shows a note', (await q.locator('.fx-maker__still').count()) === 1 && (await q.locator('.fx-maker__preview canvas').count()) === 0);
    await q.goto(base + `#/story/${SID}/1`);
    await q.waitForSelector('.room .cv-title');
    await q.waitForTimeout(500);
    ok('reduced motion: no effect canvas in the reader', (await q.locator('canvas.fx').count()) === 0);
    await r.close();
  }

  // The mood editor offers "until a paragraph".
  {
    const { ctx: m, p: q } = await open();
    await q.goto(base + `#/atelier/${SID}`);
    await q.waitForSelector('.atelier__rail');
    await q.getByRole('button', { name: 'Narrative layers' }).click();
    await q.waitForSelector('.atelier__stage .cv-para');
    await q.locator('.atelier__stage .cv-para[data-para="1"]').click();
    await q.getByLabel('Layer type').selectOption('mood');
    const lasts = q.getByLabel('Mood lasts');
    ok('mood editor has "Lasts"', (await lasts.count()) === 1);
    if (await lasts.count()) {
      await lasts.selectOption('until');
      ok('until shows its span', /Runs from paragraph 2 to paragraph 2/.test(await q.locator('.tool').innerText()));
      await q.getByRole('button', { name: 'Choose the last paragraph' }).click();
      await q.locator('.atelier__stage .cv-para[data-para="3"]').click();
      ok('picking the end updates the span', /Runs from paragraph 2 to paragraph 4/.test(await q.locator('.tool').innerText()));
    }
    await m.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
