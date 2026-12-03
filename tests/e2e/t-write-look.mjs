// Write, step 5 "Bring it to life": decide later, starter set, make it yourself, AI preview (mocked),
// draft persistence, and that nothing is applied without the writer's say-so.
import { chromium } from 'playwright';
import { routeAi } from './mock-ai.mjs';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const open = async () => {
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  // Counts React commits (through the DevTools hook) so a render loop shows up as a number.
  await ctx.addInitScript(() => {
    window.__commits = 0;
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, isDisabled: false, renderers: new Map(), inject: () => 1, onCommitFiberRoot: () => { window.__commits++; }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {} };
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  return { ctx, p };
};
const ls = (p, k) => p.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), k);
const BODY = 'The lantern swung in the attic window.\n\nSomething below the stairs began to hum.\n\nShe went down anyway.';

/** Fills steps 1 to 4 and lands on step 5. */
async function toStep5(p, title) {
  await p.goto(base + '#/write/new');
  await p.getByLabel('Search Fandoms').fill('Peter Pan');
  await p.locator('.picker .chip', { hasText: 'Peter Pan' }).click();
  await p.getByRole('button', { name: 'Next →' }).click();
  await p.locator('.rating-option', { hasText: 'General Audiences' }).click();
  await p.locator('.picker--warn .chip', { hasText: 'No warnings apply' }).click();
  await p.getByRole('button', { name: 'Next →' }).click();
  await p.getByLabel('Title (required)').fill(title);
  await p.getByRole('button', { name: 'Next →' }).click();
  await p.locator('.chapter-edit__body').fill(BODY);
  await p.getByRole('button', { name: 'Next →' }).click();
  await p.waitForSelector('.look-step');
}
const saveStory = async (p, name = 'Save to the archive') => {
  await p.getByRole('button', { name }).click();
  await p.waitForSelector('.room .cv-title');
  return decodeURIComponent(new URL(p.url()).hash.split('/')[2]);
};

try {
  // ---- Decide later (the default): nothing is added.
  {
    const { ctx, p } = await open();
    await toStep5(p, 'Plain Lantern');
    ok('five steps', (await p.locator('.steps li').count()) === 5 && (await p.locator('.steps').innerText()).includes('Bring it to life'));
    ok('step 5 heading', (await p.locator('.editor__form h2').innerText()) === 'Step 5: Bring it to life');
    ok('"Decide later" is the default', await p.getByRole('radio', { name: /Decide later/ }).isChecked());
    const ai = p.getByRole('radio', { name: /Let the AI suggest/ });
    ok('AI option greyed out without a service', await ai.isDisabled());
    ok('says why', /No AI service is configured|not running here/.test(await p.locator('.look-mode.is-off').innerText()));
    const id = await saveStory(p);
    ok('saved', !!id);
    ok('no look applied', ((await ls(p, 'kindly.appearance.v1')) ?? {})[id] === undefined);
    await ctx.close();
  }

  // ---- Starter set, kept in the draft across a reload.
  {
    const { ctx, p } = await open();
    await toStep5(p, 'Gothic Lantern');
    await p.getByRole('radio', { name: /Starter set/ }).check();
    await p.getByRole('group', { name: 'Starter sets' }).getByRole('button', { name: /Gothic/ }).click();
    ok('starter marks the match from tags', (await p.locator('.preset__hint').count()) <= 1);
    ok('preview shows the starter', (await p.locator('.look-preview .cv').evaluate((el) => el.style.getPropertyValue('--t-bg'))) === '#14101a');
    const d = await ls(p, 'kindly.draft.v1');
    ok('draft remembers the choice', d?.look?.mode === 'starter' && d.look.starter === 'gothic');
    await p.reload();
    await p.waitForSelector('.steps');
    await p.locator('.steps button', { hasText: 'Bring it to life' }).click();
    await p.waitForSelector('.look-step');
    ok('choice survives a reload', (await p.getByRole('radio', { name: /Starter set/ }).isChecked()) && (await p.getByRole('button', { name: /Gothic/ }).getAttribute('aria-pressed')) === 'true');
    const id = await saveStory(p);
    const a = (await ls(p, 'kindly.appearance.v1'))[id];
    ok('starter applied on save', a?.theme?.preset === 'gothic' && a.theme.bg === '#14101a', JSON.stringify(a?.theme?.preset));
    ok('draft cleared after saving', (await ls(p, 'kindly.draft.v1'))?.look?.mode === 'later');
    await ctx.close();
  }

  // ---- Make it yourself: colours and an effect from the maker, with a saved effect that moves to the story.
  {
    const { ctx, p } = await open();
    await toStep5(p, 'My Own Sparks');
    await p.getByRole('radio', { name: /Make it yourself/ }).check();
    await p.getByLabel('Your page colour').fill('#101820');
    await p.getByLabel('Add an animated effect').check();
    await p.waitForSelector('.fx-maker');
    await p.getByRole('button', { name: 'Lantern sparks' }).click();
    await p.locator('.fx-maker').getByLabel('Name').fill('Attic sparks');
    await p.getByRole('button', { name: 'Save effect' }).click();
    ok('preview runs the effect', (await p.locator('.look-preview canvas[data-effect="custom"]').count()) === 1);
    const id = await saveStory(p);
    const a = (await ls(p, 'kindly.appearance.v1'))[id];
    ok('own colours applied', a?.theme?.bg === '#101820');
    ok('own effect applied', a?.theme?.effect === 'custom' && a.theme.customFx?.motion === 'rise');
    const designs = await ls(p, 'kindly.design.v1');
    ok('saved effect moved to the story', designs[id]?.effects?.some((e) => e.name === 'Attic sparks'));
    ok('draft effects cleared', (designs.draft?.effects ?? []).length === 0);
    ok('reader shows it', (await p.locator('.room canvas.fx[data-effect="custom"]').count()) === 1);
    await ctx.close();
  }

  // ---- AI preview (mocked): suggestions only, reviewed one by one, applied on save.
  {
    const { ctx, p } = await open();
    const reqs = await routeAi(p, {
      direct: (body) => {
        const ch = body.chapters?.[0]?.id;
        if (body.task === 'identity') return { summary: 'Attic dusk.', theme: { bg: '#1a1420', text: '#efe6f2', accent: '#d6a2c4', effect: 'motes' } };
        if (body.task === 'moments')
          return {
            moments: [
              { chapterId: ch, paragraph: 0, kind: 'margin', trigger: 'reach', reason: 'The lantern is the first image.', motif: 'moon', caption: 'the lantern' },
              { chapterId: ch, paragraph: 1, kind: 'mood', trigger: 'reach', reason: 'The hum changes the room.', mood: { bg: '#0d0b12', text: '#e8e0ee', accent: '#9a7fc0', effect: 'fog' } },
            ],
          };
        return {};
      },
    });
    await toStep5(p, 'Attic Hum');
    const ai = p.getByRole('radio', { name: /Let the AI suggest/ });
    ok('AI option on when a service exists', await ai.isEnabled());
    await ai.check();
    await p.getByLabel('What should it feel like? (optional)').fill('quietly eerie');
    await p.getByRole('button', { name: 'Suggest effects' }).click();
    const rv = p.locator('section.review[aria-label="AI suggestions"]');
    await rv.waitFor();
    ok('AI asked for identity and moments', reqs.some((r) => r.task === 'identity' && r.brief === 'quietly eerie') && reqs.some((r) => r.task === 'moments'));
    const n = await rv.locator('.review__item').count();
    ok('three suggestions to review', n === 3, String(n));
    ok('labelled AI-suggested', (await rv.locator('.src--ai').count()) === 3);

    // Can't save with undecided suggestions.
    await p.getByRole('button', { name: 'Save to the archive' }).click();
    ok('undecided suggestions block saving', (await p.locator('.error-box').innerText()).includes('Accept or reject each suggestion'));
    ok('nothing saved', !(await p.url()).includes('#/story/'));

    // Preview, edit and accept the palette.
    await rv.getByRole('button', { name: 'Preview Palette, type and effect' }).click();
    ok('preview labels itself', (await p.locator('.look-preview h3').innerText()).includes('with Palette, type and effect'));
    ok('preview shows the palette', (await p.locator('.look-preview .cv').evaluate((el) => el.style.getPropertyValue('--t-bg'))) === '#1a1420');
    const c0 = await p.evaluate(() => window.__commits);
    await p.waitForTimeout(1000);
    const idle = (await p.evaluate(() => window.__commits)) - c0;
    ok('an open preview sits still (no render loop)', idle < 5, ` commits in 1 s`);
    await rv.getByRole('button', { name: 'Edit Palette, type and effect' }).click();
    await rv.getByLabel('Suggested page colour').fill('#201a28');
    await rv.getByRole('button', { name: 'Accept Palette, type and effect' }).click();
    const acc = p.locator('section.look-accepted');
    ok('accepted list shows the edit', (await acc.textContent()).includes('AI-suggested, edited by you'));
    // Reject one moment, accept the other.
    const labels = await rv.locator('.review__label').allTextContents();
    const mood = labels.find((l) => l.startsWith('Atmosphere shift'));
    const margin = labels.find((l) => l.startsWith('Margin motif'));
    await rv.getByRole('button', { name: `Reject ${mood}` }).click();
    await rv.getByRole('button', { name: `Accept ${margin}` }).click();
    ok('review empties', (await p.locator('section.review[aria-label="AI suggestions"]').count()) === 0);
    await acc.getByRole('button', { name: `Undo accepting ${margin}` }).click();
    ok('undo puts it back for review', (await p.locator('section.review[aria-label="AI suggestions"] .review__item').count()) === 1);
    await p.locator('section.review[aria-label="AI suggestions"]').getByRole('button', { name: `Accept ${margin}` }).click();
    const d = await ls(p, 'kindly.draft.v1');
    ok('draft stores accepted suggestions', d.look.accepted.length === 2 && d.look.pending.length === 0);

    const id = await saveStory(p);
    const a = (await ls(p, 'kindly.appearance.v1'))[id];
    ok('accepted palette applied with the edit', a?.theme?.bg === '#201a28' && a.theme.effect === 'motes', JSON.stringify(a?.theme?.bg));
    const layers = (await ls(p, 'kindly.design.v1'))[id]?.layers ?? [];
    ok('accepted moment saved and approved', layers.length === 1 && layers[0].kind === 'margin' && layers[0].approved === true && layers[0].source === 'ai');
    ok('rejected moment not saved', !layers.some((l) => l.kind === 'mood'));
    ok('reader shows the accepted moment', (await p.locator('.room .cv-margin').count()) >= 1);
    await ctx.close();
  }

  // ---- Editing an existing story: step 5 can restyle it too.
  {
    const { ctx, p } = await open();
    await toStep5(p, 'Restyle Me');
    const id = await saveStory(p);
    await p.goto(base + `#/write/${id}`);
    await p.waitForSelector('.steps');
    await p.locator('.steps button', { hasText: 'Bring it to life' }).click();
    await p.getByRole('radio', { name: /Starter set/ }).check();
    await p.getByRole('group', { name: 'Starter sets' }).getByRole('button', { name: /Celestial/ }).click();
    await saveStory(p, 'Save changes');
    ok('existing story restyled', (await ls(p, 'kindly.appearance.v1'))[id]?.theme?.preset === 'celestial');
    await ctx.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
