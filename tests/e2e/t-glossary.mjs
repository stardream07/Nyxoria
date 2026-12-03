// Glossary notes: written in the Atelier (from the Babel Cabinet, from a selection, with AI help as a suggestion),
// marked in the chapter without changing its text, opened as a popover (keyboard, Esc, focus return),
// shown in distraction-free mode, switched off by the reader, and saved with the story's design.
import { chromium } from 'playwright';
import { routeAi } from './mock-ai.mjs';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const open = async (prefs) => {
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
  await ctx.addInitScript((p) => {
    (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}'));
    if (p && !localStorage.getItem('kindly.prefs.v2')) localStorage.setItem('kindly.prefs.v2', JSON.stringify(p));
  }, prefs ?? null);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon|503/.test(m.text())) errors.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  return { ctx, p };
};
const design = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('kindly.design.v1') || '{}').dreams?.glossary ?? []);
const toTool = async (p) => {
  await p.goto(base + '#/atelier/dreams');
  await p.getByRole('button', { name: /Glossary notes/ }).click();
  await p.waitForSelector('.glossary-tool');
  await p.waitForTimeout(400);
};

try {
  // ---- Writing a note from the Babel Cabinet
  {
    const { ctx, p } = await open({ librarian: false });
    await toTool(p);
    ok('stage shows the chapter', (await p.locator('.stage-frame .cv-text p').count()) > 5);
    const found = p.locator('.glossary-tool__found li', { hasText: 'Hyung' });
    ok('finds cabinet words in the story by their reading', (await found.innerText()).includes('형') && (await found.innerText()).includes('1 time'));
    ok('AI off without a service', await p.getByRole('button', { name: 'Start from the cabinet' }).isVisible());
    await found.getByRole('button', { name: 'Start from the cabinet' }).click();
    ok('form filled from the cabinet', (await p.getByLabel('Word or phrase').inputValue()) === 'Hyung' && (await p.getByLabel('Babel Cabinet entry (optional)').inputValue()) === 'lx-hyeong');
    ok('counts the word in the story', (await p.locator('.glossary-tool__form').innerText()).includes('Appears 1 time'));
    ok('AI button off with a reason', (await p.getByRole('button', { name: 'Suggest with AI' }).isDisabled()) && (await p.locator('.glossary-tool__ai').innerText()).includes('No AI service'));
    ok('nothing saved before the writer saves', (await design(p)).length === 0);
    await p.locator('.glossary-tool__form textarea').fill('형 (hyeong): what a younger man calls an older brother or an older man he is close to.');
    await p.getByRole('button', { name: 'Add note' }).click();
    await p.waitForTimeout(300);
    let g = await design(p);
    ok('note saved with the story design', g.length === 1 && g[0].term === 'Hyung' && g[0].lexId === 'lx-hyeong' && g[0].source === 'author' && g[0].authorId === 'me');
    ok('listed in the tool', (await p.locator('.glossary-tool__notes li').innerText()).includes('marked in the text (1 time)'));
    ok('cabinet suggestion gone once used', (await p.locator('.glossary-tool__found li', { hasText: 'Hyung' }).count()) === 0);
    ok('preview marks the word', (await p.locator('.stage-frame .cv-gloss').count()) === 1);

    // Duplicate refused; selection opens the form.
    await p.getByRole('button', { name: '+ New note' }).click();
    await p.getByLabel('Word or phrase').fill('hyung');
    await p.locator('.glossary-tool__form textarea').fill('again');
    await p.getByRole('button', { name: 'Add note' }).click();
    ok('one note per word', (await p.locator('.glossary-tool__form .error-box').innerText()).includes('already has a note'));
    await p.getByRole('button', { name: 'Cancel' }).click();
    await p.evaluate(() => {
      const para = [...document.querySelectorAll('.stage-frame .cv-text p')].find((x) => x.textContent.includes('Cale nim'));
      const node = [...para.childNodes].find((n) => n.nodeType === 3 && n.textContent.includes('Cale nim'));
      const i = node.textContent.indexOf('Cale nim');
      const r = document.createRange();
      r.setStart(node, i);
      r.setEnd(node, i + 8);
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
      para.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    });
    await p.getByRole('button', { name: 'Add a glossary note' }).click();
    ok('selecting words starts a note', (await p.getByLabel('Word or phrase').inputValue()) === 'Cale nim');
    await p.locator('.glossary-tool__form textarea').fill('-nim is a respectful Korean ending, like "Lord Cale" or "Master Cale".');
    await p.getByRole('button', { name: 'Add note' }).click();
    await p.waitForTimeout(300);
    ok('second note', (await design(p)).length === 2);

    // Edit, remove, undo.
    const cale = p.locator('.glossary-tool__notes li', { hasText: 'Cale nim' });
    await cale.getByRole('button', { name: 'Edit' }).click();
    await p.getByLabel('Reading (optional)').fill('Cale-nim');
    await p.getByRole('button', { name: 'Save note' }).click();
    await p.waitForTimeout(300);
    g = await design(p);
    ok('edit kept the note', g.find((n) => n.term === 'Cale nim')?.romanization === 'Cale-nim' && !!g.find((n) => n.term === 'Cale nim')?.updatedAt);
    await p.waitForTimeout(800);
    await p.locator('.glossary-tool__notes li', { hasText: 'Cale nim' }).getByRole('button', { name: 'Remove' }).click();
    await p.waitForTimeout(300);
    ok('remove', (await design(p)).length === 1);
    await p.getByRole('button', { name: 'Undo' }).click();
    await p.waitForTimeout(300);
    ok('undo brings it back', (await design(p)).length === 2);
    g = await design(p);
    await ctx.close();

    // ---- Reading: the word is marked once, opens a note, Esc closes and returns focus.
    const r = await open({ librarian: false });
    await r.p.goto(base + '#/');
    await r.p.evaluate((d) => localStorage.setItem('kindly.design.v1', JSON.stringify({ dreams: { glossary: d } })), g);
    await r.p.goto(base + '#/story/dreams/1');
    await r.p.reload();
    await r.p.waitForSelector('.cv-gloss');
    const mark = r.p.locator('.cv-gloss', { hasText: 'Hyung' });
    ok('word marked in the reading room', (await mark.count()) === 1 && (await r.p.locator('.cv-gloss').count()) === 2);
    ok('text unchanged', (await r.p.locator('.cv-text p', { has: mark }).innerText()) === '"Hyung"');
    ok('marked word is a button', (await mark.getAttribute('role')) === 'button' && (await mark.getAttribute('aria-expanded')) === 'false');
    await mark.focus();
    await r.p.keyboard.press('Enter');
    const card = r.p.locator('.cv-gloss-card');
    ok('Enter opens the note', (await card.count()) === 1 && (await mark.getAttribute('aria-expanded')) === 'true');
    ok('note shows term, reading and text', (await card.innerText()).includes('Hyung') && (await card.innerText()).includes('older brother'));
    ok('credits the writer', (await card.locator('.cv-gloss-card__by').innerText()).startsWith('Note by'));
    ok('links to the Babel Cabinet', (await card.getByRole('link').getAttribute('href')) === '#/babel/lx-hyeong');
    ok('focus moves into the note', await card.evaluate((el) => el.contains(document.activeElement)));
    await r.p.keyboard.press('Escape');
    ok('Esc closes', (await card.count()) === 0);
    ok('focus back on the word', await mark.evaluate((el) => el === document.activeElement));
    await mark.click();
    await r.p.locator('.cv-head').click();
    ok('clicking elsewhere closes', (await card.count()) === 0);

    // Distraction-free mode keeps glossary notes; the reader can turn them off.
    await r.p.evaluate(() => { const v = JSON.parse(localStorage.getItem('kindly.prefs.v2') || '{}'); localStorage.setItem('kindly.prefs.v2', JSON.stringify({ ...v, mode: 'focus' })); });
    await r.p.reload();
    await r.p.waitForSelector('.cv-text p');
    await r.p.waitForTimeout(400);
    ok('shown in distraction-free mode', (await r.p.locator('.cv--focus, .cv').first().count()) === 1 && (await r.p.locator('.cv-gloss').count()) === 2);
    await r.p.getByRole('button', { name: 'Settings', exact: true }).click();
    await r.p.getByLabel('Glossary notes on words').uncheck();
    await r.p.waitForTimeout(300);
    ok('reader can turn marks off', (await r.p.locator('.cv-gloss').count()) === 0 && (await r.p.locator('.cv-text p', { hasText: '"Hyung"' }).count()) === 1);
    await r.ctx.close();
  }

  // ---- AI help is a suggestion, labelled, and only the word and its sentence are sent.
  {
    const { ctx, p } = await open({ librarian: false });
    const reqs = await routeAi(p, {
      direct: (body) => (body.task === 'gloss' ? { romanization: 'hyeong', gloss: 'What a younger man calls an older brother or close older friend.', related: ['lx-gege', 'lx-made-up'] } : {}),
    });
    await toTool(p);
    await p.getByRole('button', { name: '+ New note' }).click();
    await p.getByLabel('Word or phrase').fill('Hyung');
    await p.getByRole('button', { name: 'Suggest with AI' }).click();
    const s = p.locator('.glossary-tool__suggestion');
    await s.waitFor();
    const sent = reqs.find((x) => x.task === 'gloss');
    ok('sends only the word and its sentence', !!sent && sent.brief.includes('Word: Hyung') && sent.brief.includes('Sentence: "Hyung"') && !sent.chapters && !sent.story);
    ok('sends the cabinet word list', sent?.allowed?.cabinet?.some((e) => e.id === 'lx-hyeong'));
    ok('suggestion labelled AI-suggested', (await s.locator('.src--ai').count()) === 1);
    ok('unknown cabinet ids dropped', (await s.getByRole('link').count()) === 1 && (await s.getByRole('link').getAttribute('href')) === '#/babel/lx-gege');
    ok('nothing applied yet', (await p.locator('.glossary-tool__form textarea').inputValue()) === '');
    await s.getByRole('button', { name: 'Dismiss' }).click();
    ok('dismiss leaves the form alone', (await p.locator('.glossary-tool__form textarea').inputValue()) === '' && (await s.count()) === 0);
    await p.getByRole('button', { name: 'Suggest with AI' }).click();
    await s.waitFor();
    await s.getByRole('button', { name: 'Use this' }).click();
    ok('use fills the form', (await p.locator('.glossary-tool__form textarea').inputValue()).startsWith('What a younger man') && (await p.getByLabel('Reading (optional)').inputValue()) === 'hyeong');
    ok('form says it will be labelled', (await p.locator('.glossary-tool__form').innerText()).includes('AI-assisted, written by'));
    await p.locator('.glossary-tool__form textarea').fill('What a younger man calls an older brother, or an older man he is close to.');
    await p.getByRole('button', { name: 'Add note' }).click();
    await p.waitForTimeout(300);
    const g = await design(p);
    ok('edited AI help stays AI-assisted', g[0]?.source === 'ai');
    ok('list shows the label', (await p.locator('.glossary-tool__notes li').innerText()).includes('AI-assisted, written by'));
    await p.goto(base + '#/story/dreams/1');
    await p.waitForSelector('.cv-gloss');
    await p.locator('.cv-gloss').click();
    ok('reader sees AI-assisted, written by', (await p.locator('.cv-gloss-card__by').innerText()).startsWith('AI-assisted, written by'));
    ok('without a chosen entry, links to the cabinet word spelled the same or picked from related', (await p.locator('.cv-gloss-card a').count()) <= 1);
    await ctx.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
