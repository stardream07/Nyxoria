// The Babel Cabinet: demo lexicon, search and filters, the shared summary (revise, history, restore),
// individual voices (owned, helpful, reported), connections with required notes, new entries,
// the Translators' Alcove, notifications and persistence.
import { chromium } from 'playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('kindly.social.v3') || '{}'));
const entry = (d, id) => (d.lexicon ?? []).find((e) => e.id === id);

try {
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  const go = async (h) => { await p.goto(base + h); await p.waitForTimeout(500); };
  const count = () => p.locator('.lex-cards > li').count();

  // ---- The cabinet
  await go('#/');
  const nav = p.locator('.site-nav').getByRole('link', { name: 'Babel Cabinet', exact: true });
  ok('nav link', (await nav.count()) === 1);
  await nav.click();
  await p.waitForSelector('.lex-cards');
  await p.waitForTimeout(400);
  ok('cabinet page', (await p.locator('main h1').textContent()) === 'The Babel Cabinet');
  ok('demo entries seeded', (await count()) === 15, String(await count()));
  ok('terms carry their language', (await p.locator('.lex-card .lex-term[lang="ko"]').count()) === 6 && (await p.locator('.lex-card .lex-term[lang="zh-Hans"]').count()) === 6 && (await p.locator('.lex-card .lex-term[lang="ja"]').count()) === 2);
  const lang = p.getByRole('group', { name: 'Language' });
  await lang.getByRole('button', { name: 'Korean' }).click();
  await p.waitForTimeout(500);
  ok('filter by language', (await count()) === 6 && (await lang.getByRole('button', { name: 'Korean' }).getAttribute('aria-pressed')) === 'true');
  await lang.getByRole('button', { name: 'All' }).click();
  await p.waitForTimeout(500);
  await p.getByLabel('Where it lives').selectOption('Reader slang');
  await p.waitForTimeout(500);
  ok('filter by place', (await count()) === 2);
  await go('#/babel');
  await p.getByLabel('Search the cabinet').fill('shizun');
  ok('search ignores tone marks', (await count()) === 1 && (await p.locator('.lex-card .lex-term').first().textContent()) === '师尊');
  await p.getByLabel('Search the cabinet').fill('senior');
  const seniors = await p.locator('.lex-card .lex-term').allTextContents();
  ok('search finds meanings across languages', ['师兄', '선배', '先輩'].every((t) => seniors.includes(t)), seniors.join(','));
  await p.getByLabel('Search the cabinet').fill('qwertyz');
  ok('no match offers to add it', (await p.getByRole('link', { name: 'Add “qwertyz”' }).getAttribute('href')) === '#/babel/new?term=qwertyz');

  // ---- One entry: summary, voices, connections
  await go('#/babel/lx-gege');
  ok('entry page', (await p.locator('h1.lex__term').textContent()) === '哥哥' && (await p.locator('h1.lex__term').getAttribute('lang')) === 'zh-Hans');
  ok('reading shown', (await p.locator('.lex__roman').textContent()) === 'gēge');
  ok('shared summary', (await p.locator('.lex-summary__gloss').first().textContent()).startsWith('Older brother'));
  ok('revision credit', (await p.locator('.lex-summary__by').innerText()).includes('Revision 1'));
  ok('voices listed', (await p.locator('.lex-voices__list > li').count()) === 2);
  const link = p.locator('.lex-link').first();
  ok('connection shows relation and note', (await link.locator('.lex-link__rel').textContent()) === 'Close in feeling' && (await link.locator('.lex-link__note').innerText()).includes('오빠'));
  ok('connection names the other language', (await link.locator('.lex-link__lang').textContent()) === 'Korean');

  // Revise the shared summary.
  await p.getByRole('button', { name: 'Improve this summary' }).click();
  const sum = p.getByRole('textbox', { name: 'Summary', exact: true });
  await sum.fill((await sum.inputValue()) + '\n\nSometimes shortened to 哥 (gē).');
  await p.getByRole('button', { name: 'Save revision' }).click();
  ok('a revision needs a note', (await p.locator('.lex-summary .error-box').innerText()).includes('Say what you changed'));
  await p.getByLabel('What did you change?').fill('Added the short form.');
  await p.getByRole('button', { name: 'Save revision' }).click();
  ok('revision saved', (await p.locator('.lex-summary__by').innerText()).includes('Revision 2') && (await p.locator('.lex-summary').innerText()).includes('shortened to 哥'));
  await p.getByRole('button', { name: 'History (2)' }).click();
  ok('history lists both', (await p.locator('.lex-history > li').count()) === 2 && (await p.locator('.lex-history').innerText()).includes('Added the short form.'));
  await p.getByRole('button', { name: 'Restore this version' }).click();
  await p.waitForTimeout(200);
  let d = await db(p);
  let g = entry(d, 'lx-gege');
  ok('restoring adds a revision', g.revisions.length === 3 && g.revisions[2].note === 'Restored revision 1.' && g.revisions[2].restoredFrom === 'lx-gege-r1');
  ok('restored text is back', g.revisions[2].summary === g.revisions[0].summary && !(await p.locator('.lex-summary > p').allTextContents()).join(' ').includes('shortened to 哥'));
  ok('nothing lost from history', g.revisions[1].summary.includes('shortened to 哥'));
  ok('summary starter is told', d.notifications.some((n) => n.userId === 'wren' && n.kind === 'lexicon' && n.href === '#/babel/lx-gege'));

  // Voices: add, own, edit, helpful, report.
  await p.locator('.lex-voices__add').getByRole('button', { name: 'Add my voice' }).click();
  ok('empty voice refused', (await p.locator('.lex-voices__add .error-box').innerText()).includes('Write something'));
  await p.locator('.lex-voices__add').getByLabel('Your voice').fill('In my group we only say gege when teasing.');
  await p.locator('.lex-voices__add').getByLabel("Where you're reading from (optional)").fill('Reads danmei in English');
  await p.locator('.lex-voices__add').getByRole('button', { name: 'Add my voice' }).click();
  await p.waitForTimeout(200);
  const mine = p.locator('.lex-voice', { hasText: 'only say gege' });
  ok('voice added', (await mine.count()) === 1 && (await p.locator('#lex-voices').textContent()) === 'Voices (3)');
  ok('form clears', (await p.locator('.lex-voices__add').getByLabel('Your voice').inputValue()) === '');
  ok("can't mark own voice helpful", await mine.getByRole('button', { name: /Helpful/ }).isDisabled());
  await mine.getByRole('button', { name: 'Edit' }).click();
  await mine.getByLabel('Your voice').fill('In my group we only say gege when teasing each other.');
  await mine.getByRole('button', { name: 'Save' }).click();
  ok('own voice editable', (await p.locator('.lex-voice', { hasText: 'teasing each other' }).innerText()).includes('edited'));
  const ilios = p.locator('.lex-voice', { hasText: 'Little cousins' });
  await ilios.getByRole('button', { name: 'Helpful (2)' }).click();
  ok('mark helpful', (await ilios.getByRole('button', { name: /Helpful/ }).getAttribute('aria-pressed')) === 'true' && (await ilios.getByRole('button', { name: /Helpful/ }).textContent()) === 'Helpful (3)');
  ok('others cannot edit it', (await ilios.getByRole('button', { name: 'Edit' }).count()) === 0);
  d = await db(p);
  ok('helpful kept per profile', entry(d, 'lx-gege').voices.find((v) => v.id === 'lx-gege-v2').helpful.includes('me'));
  ok('voice writer is told', d.notifications.some((n) => n.userId === 'ilios' && n.kind === 'lexicon' && n.text.includes('helpful')));
  const wren = p.locator('.lex-voice', { hasText: 'most often see left' });
  await wren.getByRole('button', { name: 'Report' }).click();
  await wren.getByLabel('Reason').selectOption('Spam');
  await wren.getByRole('button', { name: 'Send report' }).click();
  ok('reported voice hidden for reporter', (await p.locator('.lex-voice--reported').count()) === 1 && (await p.locator('.lex-voice', { hasText: 'most often see left' }).count()) === 0);
  await p.locator('.lex-voice', { hasText: 'teasing each other' }).getByRole('button', { name: 'Remove' }).click();
  await p.waitForTimeout(200);
  ok('own voice removable', (await p.locator('.lex-voice', { hasText: 'teasing each other' }).count()) === 0);

  // Connections: note required, both ends show it, duplicates refused, removable by its maker.
  await go('#/babel/lx-hyeong');
  await p.getByRole('button', { name: 'Connect another word' }).click();
  await p.getByLabel('Connect to').selectOption('lx-seonbae');
  await p.getByRole('radio', { name: /Goes together with/ }).check();
  await p.getByLabel('How are they alike, and how do they differ?').fill('Both');
  await p.getByRole('button', { name: 'Connect', exact: true }).click();
  ok('connection needs a real note', (await p.locator('.lex-link-form .error-box').innerText()).includes('how they are alike'));
  await p.getByLabel('How are they alike, and how do they differ?').fill('A younger man may call a close senior 형 instead of 선배 once they are friends.');
  await p.getByRole('button', { name: 'Connect', exact: true }).click();
  await p.waitForTimeout(200);
  ok('connection added', (await p.locator('.lex-link', { hasText: '선배' }).count()) === 1);
  await go('#/babel/lx-seonbae');
  const back = p.locator('.lex-link', { hasText: '형' });
  ok('shown from the other end too', (await back.count()) === 1 && (await back.locator('.lex-link__rel').textContent()) === 'Goes together with');
  await p.getByRole('button', { name: 'Connect another word' }).click();
  await p.getByLabel('Connect to').selectOption('lx-hyeong');
  await p.getByRole('radio', { name: /Goes together with/ }).check();
  await p.getByLabel('How are they alike, and how do they differ?').fill('The same pair again, written twice.');
  await p.getByRole('button', { name: 'Connect', exact: true }).click();
  ok('duplicate refused', (await p.locator('.lex-link-form .error-box').innerText()).includes('already connected'));
  await p.getByRole('button', { name: 'Cancel' }).click();
  await back.getByRole('button', { name: 'Remove' }).click();
  await p.waitForTimeout(200);
  ok('maker can remove it', (await p.locator('.lex-link', { hasText: '형' }).count()) === 0);
  ok('demo connections are not removable by others', (await p.locator('.lex-link').getByRole('button', { name: 'Remove' }).count()) === 0);

  // ---- The Translators' Alcove opens when you follow a thread into another language.
  await go('#/room/alcove');
  ok('alcove locked at first', (await p.locator('.room-locked__riddle').innerText()).includes('Babel Cabinet'));
  await go('#/babel/lx-shizun');
  await p.locator('.lex-link__to', { hasText: '师兄' }).click();
  await p.waitForTimeout(500);
  ok('same-language thread keeps it hidden', !(await db(p)).library.me.discoveries.alcove);
  await p.locator('.lex-link__to', { hasText: '선배' }).click();
  await p.waitForTimeout(500);
  ok('crossing a language finds it', !!(await db(p)).library.me.discoveries.alcove && (await p.locator('.toast', { hasText: "The Translators' Alcove" }).count()) === 1);
  ok('followed the link', p.url().endsWith('#/babel/lx-seonbae'));
  await go('#/room/alcove');
  ok('alcove open', (await p.locator('main h1').textContent()) === "The Translators' Alcove");
  ok('threads between languages', (await p.locator('.alcove-threads > li').count()) >= 8);
  await go('#/library/discoveries');
  ok('listed with discoveries', (await p.locator('.discovery__name', { hasText: "The Translators' Alcove" }).count()) === 1);

  // ---- A new word
  await go('#/babel/new?term=선배');
  ok('term prefilled', (await p.getByLabel('Word or phrase (required)').inputValue()) === '선배');
  await p.getByLabel('Language (required)').selectOption('ko');
  await p.getByRole('button', { name: 'Put it in the cabinet' }).click();
  const box = p.locator('.lex-form .error-box');
  ok('reading required for Korean', (await box.innerText()).includes('Latin letters'));
  ok('duplicate points to the entry', (await box.getByRole('link', { name: 'Open “선배”' }).getAttribute('href')) === '#/babel/lx-seonbae');
  await p.getByLabel('Word or phrase (required)').fill('최애');
  await p.getByLabel('How it is read (required)').fill('choeae');
  await p.getByLabel('In one line (required)').fill('Your very favourite: the member or character you love most.');
  await p.getByLabel('Summary (required)').fill('최 means most and 애 means love. Fans use it for the one person in a group, or the one character in a story, they love above all.');
  await p.getByLabel('Search Where it lives').fill('Reader slang');
  await p.locator('.picker .chip', { hasText: 'Reader slang' }).first().click();
  await p.locator('.lex-form fieldset').getByLabel('Your voice').fill('Mine changes every season.');
  await p.getByRole('button', { name: 'Put it in the cabinet' }).click();
  await p.waitForSelector('h1.lex__term');
  await p.waitForTimeout(400);
  ok('new entry opens', (await p.locator('h1.lex__term').textContent()) === '최애' && (await p.locator('h1.lex__term').getAttribute('lang')) === 'ko');
  ok('with its first voice', (await p.locator('.lex-voice', { hasText: 'every season' }).count()) === 1);
  d = await db(p);
  const fresh = d.lexicon.find((e) => e.term === '최애');
  ok('saved with starter and revision', fresh?.createdBy === 'me' && fresh.revisions.length === 1 && fresh.scenes.includes('Reader slang'));
  await go('#/babel');
  ok('in the cabinet', (await count()) === 16);
  await go('#/community/activity');
  ok('shows in community activity', (await p.locator('main').innerText()).includes('wrote in the Babel Cabinet about') && (await p.locator('main a[href="#/babel/' + fresh.id + '"]').count()) >= 1);

  // ---- Persistence, and seeding once for databases saved before the cabinet existed.
  await p.reload();
  await go('#/babel/lx-gege');
  ok('revisions survive a reload', (await p.locator('.lex-summary__by').innerText()).includes('Revision 3'));
  await p.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('kindly.social.v3'));
    delete d.lexicon;
    delete d.lexLinks;
    localStorage.setItem('kindly.social.v3', JSON.stringify(d));
  });
  await p.reload();
  await go('#/babel');
  await p.waitForSelector('.lex-cards');
  ok('older databases get the demo lexicon', (await count()) === 15);

  // ---- Phone width
  await p.setViewportSize({ width: 390, height: 844 });
  await go('#/babel/lx-shizun');
  ok('no sideways scroll on a phone', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await ctx.close();
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
