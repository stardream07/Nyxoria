// Optional Markdown writing (from the problem statement): the parser reads **bold**, *italic*, ~~strike~~, https
// links, > quotes and --- dividers and leaves everything else as typed; plain stories are untouched; the Write page
// offers a format choice, a toolbar, Ctrl+B / Ctrl+I and a preview; the reader, comments on words and the HTML
// download all use the displayed text, and unsafe links never become links.
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
await ctx.addInitScript(() => {
  localStorage.setItem('kindly.entrance.v1', '1');
  if (!localStorage.getItem('kindly.session.v1')) localStorage.setItem('kindly.session.v1', JSON.stringify({ userId: 'judge' }));
});
const p = await ctx.newPage();
p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
const go = async (h, sel = 'main h1') => { await p.goto(base + h); await p.waitForSelector(sel); await p.waitForTimeout(400); };

const BODY = [
  'The **brave** one walked into the dark.',
  'She *whispered* a name that was ~~not~~ hers. See [the map](https://example.org/map).',
  '> Some doors open\n> only for readers.',
  '---',
  'A [bad link](javascript:alert(1)) stays as text, and so do snake_case_word and a lone * star.',
].join('\n\n');

try {
  // ---- The parser, run in the page through Vite.
  await go('#/');
  const t = await p.evaluate(async (u) => {
    const m = await import(u + 'src/text.ts');
    const md = (s) => m.parseChapter(s, 'markdown').blocks;
    const plain = m.parseChapter('**x** and *y*\n\n> quoted\n\n---\n\nnext').blocks;
    return {
      inline: m.parseInline('**bold** and *it* and ~~gone~~'),
      under: m.parseInline('_soft_ but snake_case_word stays'),
      lone: m.parseInline('for other men* and a * b'),
      esc: m.parseInline('\\*not italic\\*'),
      nested: m.parseInline('***both***'),
      bad: m.parseInline('[x](javascript:alert(1)) [y](data:text/html,hi)'),
      link: m.parseInline('[the **map**](https://example.org/a?b=1)'),
      quote: md('> one\n> two')[0],
      divider: md('a\n\n---\n\nb'),
      plain,
    };
  }, base);
  ok('bold, italic and strike become spans', t.inline.text === 'bold and it and gone' && JSON.stringify(t.inline.spans.map((s) => [s.kind, s.start, s.end])) === JSON.stringify([['b', 0, 4], ['i', 9, 11], ['s', 16, 20]]), JSON.stringify(t.inline));
  ok('underscore italic only at word edges', t.under.text === 'soft but snake_case_word stays' && t.under.spans.length === 1);
  ok('a lone star stays as typed', t.lone.text === 'for other men* and a * b' && t.lone.spans.length === 0);
  ok('backslash escapes', t.esc.text === '*not italic*' && t.esc.spans.length === 0);
  ok('bold inside italic', t.nested.text === 'both' && t.nested.spans.some((s) => s.kind === 'b') && t.nested.spans.some((s) => s.kind === 'i'));
  ok('only http(s) links', t.bad.spans.length === 0 && t.bad.text === '[x](javascript:alert(1)) [y](data:text/html,hi)');
  ok('link text can be styled', t.link.text === 'the map' && t.link.spans.find((s) => s.kind === 'a')?.href === 'https://example.org/a?b=1' && t.link.spans.some((s) => s.kind === 'b' && s.start === 4));
  ok('quotes lose their markers', t.quote.quote === true && t.quote.text === 'one\ntwo');
  ok('divider is a scene break', t.divider.length === 3 && t.divider[1].kind === 'break' && t.divider[2].scene === 1);
  ok('plain text is untouched', t.plain[0].text === '**x** and *y*' && !t.plain[0].spans && t.plain[1].text === '> quoted' && !t.plain[1].quote && t.plain[2].text === '---');

  // ---- Writing: the format choice, toolbar, shortcuts and preview.
  await go('#/write/new', '.editor__nav');
  await p.getByLabel('Search Fandoms').fill('Peter Pan');
  await p.locator('.picker .chip', { hasText: 'Peter Pan' }).click();
  await p.getByRole('button', { name: 'Next →' }).click();
  await p.locator('.rating-option', { hasText: 'General Audiences' }).click();
  await p.locator('.picker--warn .chip', { hasText: 'No warnings apply' }).click();
  await p.getByRole('button', { name: 'Next →' }).click();
  await p.getByLabel('Title (required)').fill('Lamplight Notes');
  await p.getByRole('button', { name: 'Next →' }).click();
  await p.waitForSelector('.chapter-edit__body');
  ok('plain text is the default', await p.getByRole('radio', { name: /^Plain text/ }).isChecked());
  ok('no toolbar for plain text', (await p.locator('.md-tools').count()) === 0);
  await p.getByRole('radio', { name: /^Markdown/ }).check();
  const bar = p.getByRole('toolbar', { name: 'Formatting for chapter 1' });
  ok('toolbar for Markdown', await bar.isVisible());
  const area = p.locator('.chapter-edit__body');
  await area.fill('Hello world');
  await area.evaluate((el) => { el.focus(); el.setSelectionRange(6, 11); });
  await p.keyboard.press('Control+b');
  await p.waitForTimeout(100);
  ok('Ctrl+B wraps the selection', (await area.inputValue()) === 'Hello **world**');
  await area.evaluate((el) => { el.focus(); el.setSelectionRange(0, 5); });
  await p.keyboard.press('Control+i');
  await p.waitForTimeout(100);
  ok('Ctrl+I wraps the selection', (await area.inputValue()) === '*Hello* **world**');
  await area.evaluate((el) => { el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
  await bar.getByRole('button', { name: 'Strikethrough' }).click();
  await p.waitForTimeout(100);
  const sel = await area.evaluate((el) => el.value.slice(el.selectionStart, el.selectionEnd));
  ok('toolbar inserts a placeholder and selects it', (await area.inputValue()) === '*Hello* **world**~~struck words~~' && sel === 'struck words');
  await area.evaluate((el) => { el.focus(); el.setSelectionRange(0, 0); });
  await bar.getByRole('button', { name: 'Quote' }).click();
  await p.waitForTimeout(100);
  ok('quote button marks the line', (await area.inputValue()).startsWith('> *Hello*'));
  await bar.getByRole('button', { name: 'Preview' }).click();
  const prev = p.getByRole('region', { name: 'Preview of chapter 1' });
  ok('preview shows the styles', (await prev.locator('strong').innerText()) === 'world' && (await prev.locator('em').innerText()) === 'Hello' && (await prev.locator('s').innerText()) === 'struck words' && (await prev.locator('.md-preview__quote').count()) === 1);
  ok('preview toggle is pressed', (await bar.getByRole('button', { name: 'Preview' }).getAttribute('aria-pressed')) === 'true');
  await area.fill(BODY);
  await p.waitForTimeout(150);
  ok('preview follows the text', (await prev.locator('a').getAttribute('href')) === 'https://example.org/map' && (await prev.locator('a').count()) === 1);
  ok('word count skips the syntax', /^\d+ words/.test(await p.locator('.chapter-edit .hint').first().innerText()) && (await p.locator('.chapter-edit .hint').first().innerText()).includes('2 scenes'));
  await p.getByRole('button', { name: 'Next →' }).click();
  await p.getByRole('button', { name: 'Save to the archive' }).click();
  await p.waitForSelector('.room .cv-title');

  // ---- Reading.
  const room = p.locator('.room .cv-text');
  ok('bold in the reader', (await room.locator('strong').innerText()) === 'brave');
  ok('italic and strike in the reader', (await room.locator('em').first().innerText()) === 'whispered' && (await room.locator('s').innerText()) === 'not');
  const link = room.locator('a.cv-link');
  ok('safe link opens in a new tab', (await link.count()) === 1 && (await link.getAttribute('href')) === 'https://example.org/map' && (await link.getAttribute('target')) === '_blank' && (await link.getAttribute('rel')).includes('noopener'));
  ok('quote set apart', (await room.locator('p.cv-md-quote').count()) === 1 && (await room.locator('p.cv-md-quote').innerText()).startsWith('Some doors open'));
  ok('divider is a scene break', (await room.locator('.cv-break[role="separator"]').count()) === 1);
  const all = await room.innerText();
  ok('no syntax on the page', !all.includes('**') && !all.includes('~~') && !all.includes('> Some') && !all.includes('](https'));
  ok('unsafe link left as text', all.includes('[bad link](javascript:alert(1))') && (await room.locator('a[href^="javascript"]').count()) === 0);
  ok('lone star and snake_case kept', all.includes('snake_case_word') && all.includes('a lone * star'));

  // A comment on words after the bold word lands on exactly those words.
  await p.evaluate(() => {
    const pEl = document.querySelector('.room .cv-para[data-para="0"] > p');
    const walker = document.createTreeWalker(pEl, NodeFilter.SHOW_TEXT);
    let node, found;
    while ((node = walker.nextNode())) { const i = node.textContent.indexOf('walked into the dark'); if (i >= 0) { found = [node, i]; break; } }
    const r = document.createRange();
    r.setStart(found[0], found[1]);
    r.setEnd(found[0], found[1] + 'walked into the dark'.length);
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
    pEl.closest('.cv').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  });
  await p.waitForTimeout(200);
  await p.getByRole('button', { name: 'Comment on these words' }).click();
  await p.locator('.para-panel textarea').last().fill('Into the dark, then.');
  await p.locator('.para-panel').getByRole('button', { name: 'Post' }).last().click();
  await p.waitForTimeout(300);
  ok('comment highlight matches the words', (await p.locator('.room .cv-para[data-para="0"] .cv-ann').innerText()) === 'walked into the dark');
  ok('bold survives the highlight', (await p.locator('.room .cv-para[data-para="0"] > p strong').innerText()) === 'brave');

  // ---- Download keeps the styles and escapes the rest.
  await go('#/story/lamplight-notes', '.room-begin');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download (HTML)' }).click()]);
  const file = await readFile(await dl.path(), 'utf8');
  ok('download keeps bold and links', file.includes('<strong>brave</strong>') && file.includes('<a href="https://example.org/map" rel="noopener noreferrer">the map</a>'));
  ok('download keeps quotes and dividers', file.includes('<blockquote><p>Some doors open<br>only for readers.</p></blockquote>') && file.includes('<hr>'));
  ok('download never links unsafe addresses', !/href="javascript/i.test(file) && file.includes('[bad link](javascript:alert(1))'));

  // ---- Editing keeps the format; old plain stories are unchanged.
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('kindly.mystories.v1')).find((s) => s.id === 'lamplight-notes'));
  ok('format is saved with the story', stored?.format === 'markdown' && stored.chapters[0].body === BODY);
  await go('#/write/lamplight-notes', '.editor__nav');
  for (let k = 0; k < 3; k++) await p.getByRole('button', { name: 'Next →' }).click();
  await p.waitForSelector('.chapter-edit__body');
  ok('editing keeps Markdown', (await p.getByRole('radio', { name: /^Markdown/ }).isChecked()) && (await p.locator('.chapter-edit__body').inputValue()) === BODY);
  await go('#/story/angel-lantern-room/1', '.cv-veil__btn');
  ok('plain stories have no Markdown', (await p.locator('.cv-text p strong, .cv-text p em, .cv-text a.cv-link, .cv-md-quote').count()) === 0);
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
