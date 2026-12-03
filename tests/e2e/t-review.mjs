// Reviewing suggestions: preview on a copy, edit, accept or reject each item, accept/reject all,
// "edited by you" labels, story-wide layer review, and undo/redo of the whole look (30 steps).
import { chromium } from 'playwright';
import { routeAi } from './mock-ai.mjs';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const SID = 'what-the-dust-remembers';
const open = async () => {
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  return { ctx, p };
};
const look = (p) => p.evaluate((sid) => JSON.parse(localStorage.getItem('kindly.appearance.v1') || '{}')[sid] ?? null, SID);
const design = (p) => p.evaluate((sid) => JSON.parse(localStorage.getItem('kindly.design.v1') || '{}')[sid] ?? null, SID);
const stageBg = (p) => p.locator('.stage-frame [style*="--t-bg"]').first().evaluate((el) => el.style.getPropertyValue('--t-bg'));
const undoBtn = (p) => p.getByRole('group', { name: 'History' }).getByRole('button', { name: 'Undo' });
const redoBtn = (p) => p.getByRole('group', { name: 'History' }).getByRole('button', { name: 'Redo' });

try {
  const { ctx, p } = await open();
  await p.goto(base + `#/atelier/${SID}`);
  await p.waitForSelector('.ai-status--off');
  ok('history starts empty', (await undoBtn(p).isDisabled()) && (await redoBtn(p).isDisabled()));

  // Identity, split into parts. Nothing changes until accepted.
  await p.getByRole('button', { name: 'Suggest a visual identity' }).click();
  const review = p.locator('section.review[aria-label="Suggested identity"]');
  await review.waitFor();
  const items = review.locator('.review__item');
  ok('identity split into parts', (await items.count()) >= 2, String(await items.count()));
  ok('parts labelled rule-based', (await review.locator('.src--rules').count()) === (await items.count()));
  ok('nothing saved yet', (await look(p)) === null && (await design(p)) === null);

  // Edit one part, preview it on a copy, then accept only that part.
  await review.getByRole('button', { name: 'Edit Palette, type and effect' }).click();
  await review.getByLabel('Suggested page colour').fill('#123456');
  ok('edited item says so', (await review.locator('.review__item').first().textContent()).includes('Rule-based, edited by you'));
  ok('editing saves nothing', (await look(p)) === null);
  const before = await stageBg(p);
  await review.getByRole('button', { name: 'Preview Palette, type and effect' }).click();
  ok('preview banner', (await p.locator('.preview-banner').innerText()).includes('Nothing is saved until you accept it'));
  ok('stage shows the suggestion', (await stageBg(p)) === '#123456', `${before} -> ${await stageBg(p)}`);
  ok('preview saves nothing', (await look(p)) === null);
  await review.getByLabel('Suggested page colour').fill('#223344');
  ok('preview follows edits', (await stageBg(p)) === '#223344');
  await review.getByLabel('Suggested page colour').fill('#123456');
  await review.getByRole('button', { name: 'Stop previewing Palette, type and effect' }).click();
  ok('stop preview restores the stage', (await stageBg(p)) === before && (await p.locator('.preview-banner').count()) === 0);
  await review.getByRole('button', { name: 'Preview Palette, type and effect' }).click();
  await p.locator('.preview-banner').getByRole('button', { name: 'Stop preview' }).click();
  ok('banner stops the preview too', (await stageBg(p)) === before && (await review.getByRole('button', { name: 'Preview Palette, type and effect' }).count()) === 1);
  await review.getByRole('button', { name: 'Accept Palette, type and effect' }).click();
  let a = await look(p);
  ok('accepted part applied with the edit', a?.theme?.bg === '#123456', a?.theme?.bg);
  ok('accepted part leaves the list', (await review.locator('.review__item').count()) === (await items.count()) && !(await review.innerText()).includes('Palette, type and effect'));
  ok('other parts not applied', (await design(p)) === null);
  const motifBefore = (await design(p))?.motif ?? null;
  await review.getByRole('button', { name: 'Reject Motif, sound and motion' }).click();
  ok('rejected part gone', !(await p.locator('section.review[aria-label="Suggested identity"]').innerText().catch(() => '')).includes('Motif, sound and motion'));
  ok('rejected part not applied', ((await design(p))?.motif ?? null) === motifBefore);
  if (await p.locator('section.review[aria-label="Suggested identity"]').count()) {
    await p.locator('section.review[aria-label="Suggested identity"]').getByRole('button', { name: 'Reject all' }).click();
  }
  ok('review closes when empty', (await p.locator('section.review[aria-label="Suggested identity"]').count()) === 0);

  // Undo and redo the whole look.
  await undoBtn(p).click();
  a = await look(p);
  ok('undo restores the palette', a?.theme?.bg === '#2b2925', a?.theme?.bg);
  ok('redo is available', await redoBtn(p).isEnabled());
  await redoBtn(p).click();
  ok('redo re-applies', (await look(p))?.theme?.bg === '#123456');

  // Scenes: accept all, then one undo step takes them all back.
  await p.getByRole('button', { name: 'Theme each scene' }).click();
  const scenes = p.locator('section.review[aria-label="Scene looks"]');
  await scenes.waitFor();
  const nScenes = await scenes.locator('.review__item').count();
  ok('scene suggestions listed', nScenes >= 1, String(nScenes));
  const scenesBefore = JSON.stringify((await look(p))?.scenes ?? {});
  await scenes.getByRole('button', { name: 'Accept all' }).click();
  a = await look(p);
  ok('accept all applies every scene', JSON.stringify(a?.scenes ?? {}) !== scenesBefore && Object.keys(a?.scenes ?? {}).length >= nScenes, JSON.stringify(Object.keys(a?.scenes ?? {})));
  ok('scene list closes', (await p.locator('section.review[aria-label="Scene looks"]').count()) === 0);
  await p.waitForTimeout(800);
  await undoBtn(p).click();
  ok('one undo takes them all back', JSON.stringify((await look(p))?.scenes ?? {}) === scenesBefore);

  // Moments become drafts; Layers reviews them story-wide.
  await p.getByRole('button', { name: 'Find visual moments' }).click();
  await p.waitForFunction((sid) => (JSON.parse(localStorage.getItem('kindly.design.v1') || '{}')[sid]?.layers ?? []).some((l) => !l.approved), SID);
  let d = await design(p);
  const drafts = d.layers.filter((l) => !l.approved);
  ok('moments saved only as drafts', drafts.length > 0 && drafts.every((l) => l.source === 'rules'));
  await p.getByRole('button', { name: 'Narrative layers' }).click();
  const lr = p.locator('section.review[aria-label^="Suggested moments"]');
  await lr.waitFor();
  ok('Layers lists every draft in the story', (await lr.locator('.review__item').count()) === drafts.length, `${await lr.locator('.review__item').count()} vs ${drafts.length}`);
  ok('drafts show their origin', (await lr.locator('.src--rules').count()) === drafts.length);
  const first = lr.locator('.review__item').first();
  const firstLabel = (await first.locator('.review__label').textContent()).trim();
  await first.getByRole('button', { name: `Edit ${firstLabel}` }).click();
  await p.waitForSelector('.tool button:has-text("Approve and save")');
  // Make a real change: switch the trigger to a different one (or, for layers without a trigger, the caption).
  const trig = p.getByLabel('Trigger', { exact: true });
  if (await trig.count()) {
    const cur = await trig.inputValue();
    const opts = await trig.locator('option').evaluateAll((os) => os.map((o) => o.value));
    await trig.selectOption(opts.find((o) => o !== cur));
  } else await p.getByLabel('Caption (optional)').first().fill('Edited by the writer');
  await p.getByRole('button', { name: 'Approve and save' }).click();
  d = await design(p);
  const edited = d.layers.find((l) => l.id === drafts[0].id);
  ok('edited suggestion accepted and marked', edited?.approved === true && edited?.edited === true, JSON.stringify({ a: edited?.approved, e: edited?.edited }));
  ok('layers list says "edited by you"', (await p.locator('.layer-row .src--edited').count()) >= 1 && (await p.locator('.layer-row .src--edited').first().textContent()).includes('edited by you'));
  if ((await lr.count()) && (await lr.locator('.review__item').count()) > 1) {
    const second = lr.locator('.review__item').first();
    const lbl = (await second.locator('.review__label').textContent()).trim();
    await second.getByRole('button', { name: `Preview ${lbl}` }).click();
    ok('layer preview banner', await p.locator('.preview-banner').isVisible());
    ok('layer preview saves nothing', (await design(p)).layers.filter((l) => !l.approved).length === drafts.length - 1);
    await second.getByRole('button', { name: `Accept ${lbl}` }).click();
    ok('accept one layer', (await design(p)).layers.filter((l) => !l.approved).length === drafts.length - 2);
  }
  if (await lr.count()) await lr.getByRole('button', { name: 'Reject all' }).click();
  d = await design(p);
  ok('reject all clears drafts story-wide', d.layers.every((l) => l.approved));
  await ctx.close();

  // With an AI service: labels say "AI-suggested", and "edited by you" after a change.
  {
    const { ctx: c2, p: q } = await open();
    await routeAi(q, {
      direct: (body) =>
        body.task === 'identity'
          ? { summary: 'Ash and ember.', rationale: 'Dust over a battlefield.', theme: { bg: '#222018', text: '#eee6d6', accent: '#c9a25a', effect: 'ash', effectIntensity: 0.5 }, cover: { bg: '#3a3328', ink: '#f2e6cc' }, motif: 'sword', ambience: 'wind' }
          : {},
    });
    await q.goto(base + `#/atelier/${SID}`);
    await q.waitForSelector('.ai-status--on');
    await q.getByRole('button', { name: 'Suggest a visual identity' }).click();
    const rv = q.locator('section.review[aria-label="Suggested identity"]');
    await rv.waitFor();
    ok('AI parts labelled AI-suggested', (await rv.locator('.src--ai').count()) === (await rv.locator('.review__item').count()) && (await rv.textContent()).includes('AI-suggested'));
    await rv.getByRole('button', { name: 'Edit Motif, sound and motion' }).click();
    await rv.getByLabel('Suggested motif').selectOption('rose');
    ok('AI edited label', (await rv.textContent()).includes('AI-suggested, edited by you'));
    await rv.getByRole('button', { name: 'Accept all' }).click();
    const dd = await design(q);
    ok('AI accept all uses the edit', dd?.motif === 'rose' && dd?.ambience?.sound === 'wind' && dd?.cover?.ink === '#f2e6cc', JSON.stringify({ m: dd?.motif, s: dd?.ambience?.sound }));
    ok('AI accept all applies the palette', (await look(q))?.theme?.bg === '#222018');
    await c2.close();
  }

  // History keeps the last 30 steps.
  {
    const { ctx: c3, p: q } = await open();
    await q.goto(base + `#/atelier/${SID}`);
    await q.waitForSelector('.atelier__rail');
    await q.getByRole('button', { name: 'Palette and type' }).click();
    // Dragging a slider is many changes in a moment; it counts as one step.
    await q.getByLabel('Animated effect').selectOption('snow');
    await q.waitForTimeout(800);
    const slider = q.getByRole('slider', { name: 'Effect amount' });
    const amount0 = Number(await slider.inputValue());
    const target = amount0 === 0.9 ? '0.3' : '0.9';
    for (const v of ['0.4', '0.6', '0.8', target]) await slider.fill(v);
    ok('slider drag saved', (await look(q))?.theme?.effectIntensity === Number(target));
    await q.waitForTimeout(800);
    await undoBtn(q).click();
    ok('rapid changes count as one step', (await look(q))?.theme?.effectIntensity === amount0 && (await look(q))?.theme?.effect === 'snow', String((await look(q))?.theme?.effectIntensity));
    await redoBtn(q).click();
    const fx = ['rain', 'snow', 'ash', 'stars', 'embers', 'fog'];
    for (let i = 0; i < 32; i++) {
      await q.getByLabel('Animated effect').selectOption(fx[i % fx.length]);
      await q.waitForTimeout(740);
    }
    let n = 0;
    while (n < 40 && (await undoBtn(q).isEnabled())) {
      await undoBtn(q).click();
      n++;
    }
    ok('undo goes back 30 steps, no more', n === 30, String(n));
    await c3.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
