// Drawing pad (particle sprites and illustrations) and "describe it in words" (word list, AI, AI failure),
// plus the server's effect task against a fake upstream.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { createAiHandler } from '../../server/ai.mjs';
import { routeAi, startUpstream } from './mock-ai.mjs';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const SID = 'small-garden-after-rain';
const open = async () => {
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon|status of 5\d\d/.test(m.text())) errors.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  return { ctx, p };
};
const theme = async (p) => (await p.evaluate(() => JSON.parse(localStorage.getItem('kindly.appearance.v1') || '{}')))[SID]?.theme ?? {};
const toMaker = async (p) => {
  await p.goto(base + `#/atelier/${SID}`);
  await p.waitForSelector('.atelier__rail');
  await p.getByRole('button', { name: 'Palette and type' }).click();
  await p.getByLabel('Animated effect').selectOption('custom');
  await p.waitForSelector('.fx-maker');
};
/** Draws a short zig-zag on the pad's canvas with the mouse. */
async function scribble(p) {
  const box = await p.locator('dialog.drawpad canvas').boundingBox();
  const x = box.x + box.width * 0.3;
  const y = box.y + box.height * 0.3;
  await p.mouse.move(x, y);
  await p.mouse.down();
  for (let i = 1; i <= 8; i++) await p.mouse.move(x + i * box.width * 0.05, y + (i % 2 ? 1 : -1) * box.height * 0.08);
  await p.mouse.up();
}
const inkPixels = (p) =>
  p.locator('dialog.drawpad canvas').evaluate((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n;
  });

try {
  // ---- The server's effect task, against a fake OpenAI-compatible upstream.
  {
    const up = await startUpstream((user) => (user.includes('Task: effect') ? { summary: 'Gold sparks rising.', effect: { shape: 'dot', motion: 'rise', speed: 0.6, colors: ['#e8c25a'] } } : {}));
    const handler = createAiHandler({ AI_API_KEY: 'test-key', AI_TEXT_MODEL: 'mock-model', AI_BASE_URL: up.url });
    const srv = createServer((req, res) => handler(req, res));
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const api = `http://127.0.0.1:${srv.address().port}/api/ai/direct`;
    const post = (body) => fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const r1 = await post({ task: 'effect', brief: 'slow gold sparks rising', allowed: { shapes: ['dot'], motions: ['rise'] } });
    const j1 = await r1.json();
    ok('server: effect task answers', r1.status === 200 && j1.result?.effect?.motion === 'rise', JSON.stringify(j1));
    const sent = up.calls[0]?.body?.messages?.find((m) => m.role === 'user')?.content ?? '';
    ok('server: sends the description', sent.includes("Author's description: slow gold sparks rising"));
    ok('server: sends no story text for effects', !sent.includes('Text:') && !sent.includes('Summary:'));
    ok('server: asks for JSON', up.calls[0]?.body?.response_format?.type === 'json_object');
    const r2 = await post({ task: 'nonsense' });
    ok('server: unknown task refused', r2.status === 400);
    srv.close();
    await up.close();
  }

  const { ctx, p } = await open();
  await toMaker(p);

  // ---- Drawing a particle sprite.
  await p.getByRole('button', { name: 'Draw it', exact: true }).first().click();
  await p.waitForSelector('dialog.drawpad[open]');
  ok('sprite pad opens as a dialog', await p.locator('dialog.drawpad--sprite').isVisible());
  ok('sprite canvas is 256 px', (await p.locator('dialog.drawpad canvas').evaluate((c) => `${c.width}x${c.height}`)) === '256x256');
  ok('nothing to save yet', await p.getByRole('button', { name: 'Use this drawing' }).isDisabled());
  await scribble(p);
  ok('drawing leaves ink', (await inkPixels(p)) > 50);
  await p.getByRole('button', { name: 'Undo stroke' }).click();
  ok('undo removes the stroke', (await inkPixels(p)) === 0);
  ok('after undo: nothing to save', await p.getByRole('button', { name: 'Use this drawing' }).isDisabled());
  await scribble(p);
  await p.getByRole('button', { name: 'Eraser' }).click();
  ok('eraser is selectable', (await p.getByRole('button', { name: 'Eraser' }).getAttribute('aria-pressed')) === 'true');
  await p.getByRole('button', { name: 'Pen' }).click();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  ok('Escape closes without saving', (await p.locator('dialog.drawpad').count()) === 0 && !(await theme(p)).customFx?.image);
  await p.getByRole('button', { name: 'Draw it', exact: true }).first().click();
  await p.waitForSelector('dialog.drawpad[open]');
  await scribble(p);
  ok('sprite sheet stays transparent', await p.locator('dialog.drawpad canvas').evaluate((c) => c.getContext('2d').getImageData(1, 1, 1, 1).data[3] === 0));
  await p.getByRole('button', { name: 'Use this drawing' }).click();
  await p.waitForFunction(() => !document.querySelector('dialog.drawpad'));
  let t = await theme(p);
  ok('drawing becomes the particle picture', t.customFx?.shape === 'image' && t.customFx.image?.startsWith('asset:'), JSON.stringify(t.customFx));
  const stored = await p.evaluate(async (ref) => {
    const id = ref.slice('asset:'.length);
    const db = await new Promise((res, rej) => { const r = indexedDB.open('kindly-assets'); r.onsuccess = () => res(r.result); r.onerror = rej; });
    const blob = await new Promise((res) => { const q = db.transaction('assets').objectStore('assets').get(id); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
    return blob ? { type: blob.type, size: blob.size } : null;
  }, t.customFx.image);
  ok('drawing stored as a PNG on this device', stored?.type === 'image/png' && stored.size > 100, JSON.stringify(stored));

  // ---- Drawing an illustration (any image picker).
  await p.getByRole('button', { name: 'Draw background image' }).click();
  await p.waitForSelector('dialog.drawpad--illustration[open]');
  ok('illustration canvas is 1600 by 1000', (await p.locator('dialog.drawpad canvas').evaluate((c) => `${c.width}x${c.height}`)) === '1600x1000');
  await scribble(p);
  await p.getByRole('button', { name: 'Use this drawing' }).click();
  await p.waitForFunction(() => !document.querySelector('dialog.drawpad'));
  t = await theme(p);
  ok('illustration becomes the background', t.background === 'image' && t.bgImage?.startsWith('asset:'));
  await p.getByLabel('Background style').selectOption('gradient');

  // ---- Describe it in words, with no AI service: the word list, clearly labelled.
  ok('says no AI service', (await p.locator('.fx-describe').innerText()).includes('a word list reads your description'));
  await p.getByLabel('What should readers see?').fill('Slow golden sparks rising, with a soft glow and purple elephants');
  await p.getByRole('button', { name: 'Suggest an effect' }).click();
  const sug = p.locator('.fx-describe__sug');
  ok('suggestion labelled rule-based', (await sug.locator('.src--rules').count()) === 1);
  const words = await sug.locator('.fx-describe__words').innerText();
  ok('lists the words it understood', ['golden', 'sparks', 'rising', 'slow', 'glow', 'purple'].every((w) => words.includes(w)), words);
  ok('names words it did not know', (await sug.innerText()).includes('Not in the word list: elephants'));
  ok('suggestion has its own preview', (await sug.locator('canvas[data-effect="custom"]').count()) === 1);
  const before = JSON.stringify((await theme(p)).customFx);
  await sug.getByRole('button', { name: 'Discard' }).click();
  ok('discard changes nothing', JSON.stringify((await theme(p)).customFx) === before);
  await p.getByRole('button', { name: 'Suggest an effect' }).click();
  await p.locator('.fx-describe__sug').getByRole('button', { name: 'Use this' }).click();
  t = await theme(p);
  ok('word list result applied', t.customFx.shape === 'dot' && t.customFx.motion === 'rise' && t.customFx.speed === 0.5 && t.customFx.glow === 0.7, JSON.stringify(t.customFx));
  ok('word list colours', t.customFx.colors.includes('#e8c25a') && t.customFx.colors.includes('#a58ad8'));
  ok('picture kept for later', t.customFx.image?.startsWith('asset:'));
  await ctx.close();

  // ---- With an AI service (mocked in the browser): the result is cleaned before use.
  {
    const { ctx: c2, p: q } = await open();
    let fail = false;
    const reqs = await routeAi(q, {
      direct: (body) =>
        fail
          ? { status: 502, error: 'The AI service returned 502.' }
          : body.task === 'effect'
            ? { summary: 'Embers lifting off a pyre.', effect: { shape: 'image', motion: 'rise', speed: 9, size: 400, density: 2, colors: ['#FF5500', 'not-a-colour', '#aa2200', '#111111', '#222222'], glow: 0.9, wind: 3 } }
            : {},
    });
    await toMaker(q);
    ok('AI: says it uses the service', (await q.locator('.fx-describe').innerText()).includes('Uses the AI service'));
    await q.getByLabel('What should readers see?').fill('embers lifting off a funeral pyre');
    await q.getByRole('button', { name: 'Suggest an effect' }).click();
    await q.waitForSelector('.fx-describe__sug');
    ok('AI: suggestion labelled AI', (await q.locator('.fx-describe__sug .src--ai').count()) === 1);
    ok('AI: request is the effect task', reqs.at(-1)?.task === 'effect' && reqs.at(-1)?.brief === 'embers lifting off a funeral pyre');
    ok('AI: pictures not offered to the model', !reqs.at(-1)?.allowed?.shapes?.includes('image') && reqs.at(-1)?.allowed?.motions?.includes('rise'));
    ok('AI: nothing applied before choosing', (await theme(q)).customFx?.motion !== 'rise');
    await q.locator('.fx-describe__sug').getByRole('button', { name: 'Use this' }).click();
    const a = (await theme(q)).customFx;
    ok('AI: invalid shape dropped', a.shape === 'dot');
    ok('AI: numbers clamped', a.speed === 3 && a.size === 40 && a.density === 1 && a.wind === 1, JSON.stringify(a));
    ok('AI: colours cleaned and capped at three', JSON.stringify(a.colors) === JSON.stringify(['#ff5500', '#aa2200', '#111111']), JSON.stringify(a.colors));

    fail = true;
    await q.getByLabel('What should readers see?').fill('slow snow falling');
    await q.getByRole('button', { name: 'Suggest an effect' }).click();
    await q.waitForSelector('.fx-describe__sug');
    ok('AI failure: falls back to the word list', (await q.locator('.fx-describe__sug .src--rules').count()) === 1);
    ok('AI failure: says why', (await q.locator('.fx-describe__sug').innerText()).includes("didn't answer"));
    await c2.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
