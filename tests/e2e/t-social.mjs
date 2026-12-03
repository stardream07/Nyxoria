import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
// Screenshots for manual review go to tests/e2e/.shots (gitignored).
const shot = (n) => fileURLToPath(new URL(`./.shots/${n}`, import.meta.url));
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
const p = await ctx.newPage();
var errors = [];
p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
p.on('dialog', (d) => d.accept());
const go = async (h, sel) => { await p.goto(base + h); if (sel) await p.waitForSelector(sel); await p.waitForTimeout(250); };
const switchTo = async (name) => {
  await p.locator('.user-menu__btn').click();
  await p.locator('.site-tools .user-menu__switch button', { hasText: name }).click();
  await p.waitForTimeout(250);
};
const selectWords = async (scope, paraIdx, words) => {
  await p.evaluate(({ scope, paraIdx, words }) => {
    const pEl = document.querySelector(`${scope} .cv-para[data-para="${paraIdx}"] > p`);
    const walker = document.createTreeWalker(pEl, NodeFilter.SHOW_TEXT);
    let node, found;
    while ((node = walker.nextNode())) { const i = node.textContent.indexOf(words); if (i >= 0) { found = [node, i]; break; } }
    const r = document.createRange();
    r.setStart(found[0], found[1]);
    r.setEnd(found[0], found[1] + words.length);
    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
    pEl.closest('.cv').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  }, { scope, paraIdx, words });
  await p.waitForTimeout(150);
};
try {
  // ---------- Part 1: navigation ----------
  await go('#/stacks', '.volume');
  for (const l of ['Archive', 'Fandoms', 'Write', 'Atelier', 'Community']) ok(`nav: ${l}`, await p.locator('.site-nav a', { hasText: l }).isVisible());
  await p.locator('.user-menu__btn').click();
  for (const l of ['My Profile', 'My Library', 'Following', 'Inbox', 'Notifications']) ok(`user menu: ${l}`, await p.locator('.site-tools .user-menu__links a', { hasText: l }).isVisible());
  ok('unread badges (seed message)', (await p.locator('.site-tools .icon-link .nav-badge').count()) >= 1);
  await p.keyboard.press('Escape');
  for (const [h, t] of [['#/library', 'My Library'], ['#/following', 'Following'], ['#/inbox', 'Inbox'], ['#/notifications', 'Notifications'], ['#/profile', ''], ['#/community', 'Community']]) {
    await go(h, 'main h1');
    const h1 = await p.locator('main h1').first().innerText();
    ok(`page ${h}`, t ? h1 === t : h1.length > 0, h1);
  }

  // Profile edit
  await go('#/profile', '.profile__head');
  await p.getByRole('button', { name: 'Edit profile' }).click();
  await p.getByLabel('Display name').fill('Mira');
  ok('profile name in header', (await p.locator('.user-menu__name').innerText()) === 'Mira');

  // ---------- Part 2: following ----------
  await go('#/author/wren', '.profile__head');
  const before = Number((await p.locator('.profile__counts a').first().innerText()).match(/\d+/)[0]);
  await p.getByRole('button', { name: '+ Follow author' }).click();
  const after = Number((await p.locator('.profile__counts a').first().innerText()).match(/\d+/)[0]);
  ok('follow author increments followers', after === before + 1, `${before}->${after}`);
  await go('#/fandom/Dracula', '.fandom-page__head');
  await p.getByRole('button', { name: '+ Follow fandom' }).click();
  await go('#/story/tea-for-the-recently-deceased', '.lp');
  await p.getByRole('button', { name: '+ Subscribe' }).click();
  await go('#/following/authors', 'main h1');
  ok('following page lists author', (await p.locator('.person', { hasText: 'Wren Lantern' }).count()) === 1);
  await go('#/following/fandoms', 'main h1');
  ok('following page lists fandom', (await p.locator('.person', { hasText: 'Dracula' }).count()) === 1);
  await go('#/following', 'main h1');
  ok('feed shows author announcement + chapters', (await p.locator('.feed li', { hasText: 'Announcement' }).count()) >= 1 && (await p.locator('.feed li').count()) >= 3);

  // Switch to Wren: sees the new follower notification, posts an announcement
  await switchTo('Wren Lantern');
  await go('#/notifications', '.notes');
  ok('new follower notification', (await p.locator('.note', { hasText: 'Mira started following you' }).count()) === 1);
  await go('#/profile', '.profile__head');
  await p.getByLabel('Tell your followers something').fill('Chapter three is coming at midnight.');
  await p.getByRole('button', { name: 'Post announcement' }).click();
  ok('announcement on profile', await p.locator('#announcements ~ ul.feed p', { hasText: 'Chapter three is coming at midnight.' }).isVisible());

  // ---------- Inbox ----------
  await go('#/inbox/cv-demo-welcome', '.messages');
  await p.locator('#msg-input').fill('Hello Mira, glad you are here.');
  await p.getByRole('button', { name: 'Send' }).click();
  await go('#/stacks', '.volume');
  await switchTo('Mira');
  await go('#/stacks', '.volume');
  ok('header unread message badge', (await p.locator('.icon-link[href="#/inbox"] .nav-badge').count()) === 1);
  await go('#/notifications', '.notes');
  ok('announcement notification', (await p.locator('.note', { hasText: 'Chapter three is coming at midnight' }).count()) === 1);
  ok('message notification', (await p.locator('.note', { hasText: 'Hello Mira' }).count()) === 1);
  await go('#/inbox', '.inbox__list');
  ok('conversation shows unread', (await p.locator('.conv.is-unread').count()) === 1);
  await p.locator('.conv').first().click();
  await p.waitForSelector('.msg');
  await p.waitForTimeout(300);
  ok('opening clears unread', (await p.locator('.conv.is-unread').count()) === 0);
  ok('messages have timestamps', (await p.locator('.msg time').count()) >= 2);
  await p.locator('#msg-input').fill('Thank you!');
  await p.getByRole('button', { name: 'Send' }).click();
  ok('own message shown', (await p.locator('.msg--mine', { hasText: 'Thank you!' }).count()) === 1);
  // Message permissions
  await switchTo('Ilios Grey');
  await go('#/profile', '.profile__head');
  await p.getByRole('button', { name: 'Edit profile' }).click();
  await p.getByLabel('Who can message you').selectOption('nobody');
  await switchTo('Mira');
  await go('#/inbox', '.inbox__list');
  ok('policy blocks new conversation', await p.locator('option', { hasText: 'Ilios Grey (Ilios Grey has turned off messages.)' }).count() === 1);

  // ---------- Part 3: paragraph comments ----------
  await go('#/story/angel-lantern-room/2', '.room .cv');
  if (await p.locator('.cv-veil').count()) await p.getByRole('button', { name: 'Lift the veil' }).click();
  const seeded = p.locator('.room .cv-para[data-para="4"] .cv-note-btn');
  ok('indicator on discussed paragraph', (await seeded.locator('.cv-note-btn__n').innerText()) === '2');
  ok('range highlight from seed', (await p.locator('.room .cv-para[data-para="4"] .cv-ann').count()) >= 1);
  await seeded.click();
  ok('panel opens under paragraph', (await p.locator('.room .cv-para[data-para="4"] .para-panel').count()) === 1);
  ok('threaded seed reply', (await p.locator('.para-panel .comment-tree .comment-tree .comment', { hasText: 'That line took me a week' }).count()) === 1);
  const pid4 = await p.locator('.room .cv-para[data-para="4"]').getAttribute('data-pid');
  // reply to Hollyhock's comment
  await p.locator('.para-panel .comment', { hasText: 'The cut-out letter image' }).first().getByRole('button', { name: 'Reply' }).first().click();
  await p.locator('.para-panel .composer--compact textarea').fill('Agreed, it haunts me.');
  await p.locator('.para-panel .composer--compact').getByRole('button', { name: 'Post' }).click();
  ok('reply posted in thread', (await p.locator('.para-panel .comment-tree .comment-tree .comment__text', { hasText: 'Agreed, it haunts me.' }).count()) === 1);
  await p.locator('.para-panel__close').click();
  // new paragraph comment via hover control
  await p.locator('.room .cv-para[data-para="0"]').hover();
  const revealed = await p
    .waitForFunction(() => getComputedStyle(document.querySelector('.room .cv-para[data-para="0"] .cv-note-btn')).opacity === '1', null, { timeout: 3000 })
    .then(() => true, () => false);
  ok('hover reveals control', revealed);
  await p.locator('.room .cv-para[data-para="0"] .cv-note-btn').click();
  await p.locator('.para-panel textarea').last().fill('The lantern room is such a good setting.');
  await p.locator('.para-panel').getByRole('button', { name: 'Post' }).last().click();
  ok('paragraph indicator appears', (await p.locator('.room .cv-para[data-para="0"] .cv-note-btn__n').innerText()) === '1');
  await p.locator('.para-panel__close').click();
  // text-range annotation
  await selectWords('.room', 1, 'the light is best there');
  ok('selection toolbar', await p.getByRole('button', { name: 'Comment on these words' }).isVisible());
  await p.getByRole('button', { name: 'Comment on these words' }).click();
  ok('panel quotes selection', (await p.locator('.para-panel .composer__quote').innerText()).includes('the light is best there'));
  await p.locator('.para-panel textarea').last().fill('Agatha choosing the light, of course.');
  await p.locator('.para-panel').getByRole('button', { name: 'Post' }).last().click();
  ok('range highlighted in text', (await p.locator('.room .cv-para[data-para="1"] .cv-ann').innerText()) === 'the light is best there');
  ok('paragraph text unchanged', (await p.locator('.room .cv-para[data-para="1"] > p').innerText()).startsWith('I went up with my sewing because the light is best there'));
  // chapter discussion with threaded reply
  await p.locator('#chapter-discussion textarea').first().fill('What a chapter.');
  await p.locator('#chapter-discussion').getByRole('button', { name: 'Post' }).first().click();
  await p.locator('#chapter-discussion .comment', { hasText: 'What a chapter.' }).getByRole('button', { name: 'Reply' }).click();
  await p.locator('#chapter-discussion .composer--compact textarea').fill('Seconded.');
  await p.locator('#chapter-discussion .composer--compact').getByRole('button', { name: 'Post' }).click();
  ok('chapter discussion threaded', (await p.locator('#chapter-discussion .comment-tree .comment-tree .comment', { hasText: 'Seconded.' }).count()) === 1);
  ok('passage index lists notes', (await p.locator('.passage-index summary', { hasText: 'Passages with notes' }).count()) === 1);
  // persistence + stays attached after reload
  await p.reload();
  await p.waitForSelector('.room .cv');
  ok('notes persist on same paragraph', (await p.locator(`.room .cv-para[data-pid="${pid4}"] .cv-note-btn__n`).innerText()) === '3');
  ok('range note persists', (await p.locator('.room .cv-para[data-para="1"] .cv-ann').count()) === 1);
  // report Wren's comment, then moderate as Wren
  await p.locator('.room .cv-para[data-para="4"] .cv-note-btn').click();
  const wrenC = p.locator('.para-panel .comment', { hasText: 'That line took me a week' }).first();
  await wrenC.getByRole('button', { name: 'Report' }).first().click();
  // Wren is the author of her own comment; report Hollyhock's instead (Wren reviews as story owner)
  await p.locator('.para-panel .report-inline').getByRole('button', { name: 'Cancel' }).click();
  const hollyC = p.locator('.para-panel .comment', { hasText: 'The cut-out letter image' }).first();
  await hollyC.getByRole('button', { name: 'Report' }).first().click();
  await p.locator('.para-panel .report-inline select').selectOption('Spam');
  await p.locator('.para-panel .report-inline').getByRole('button', { name: 'Send report' }).click();
  ok('report filed', (await hollyC.getByText('Reported').count()) >= 1);
  // block Hollyhock: her comments disappear for me
  await go('#/author/hollyhock', '.profile__head');
  await p.getByRole('button', { name: 'Block' }).click();
  await go('#/story/angel-lantern-room/2', '.room .cv');
  ok('blocked user comments hidden', (await p.locator('.room .cv-para[data-para="4"] .cv-note-btn__n').innerText()) === '2');
  await go('#/author/hollyhock', '.profile__head');
  await p.getByRole('button', { name: 'Unblock' }).click();
  // Wren moderates
  await switchTo('Wren Lantern');
  await go('#/notifications?tab=moderation', 'main h1');
  ok('owner gets report in queue', (await p.locator('.report-list li', { hasText: 'Spam' }).count()) === 1);
  await p.locator('.report-list li', { hasText: 'Spam' }).getByRole('button', { name: 'Hide it' }).click();
  await go('#/story/angel-lantern-room', '.lp');
  await p.getByRole('tab', { name: 'Moderation' }).click();
  await p.getByLabel('Allow comments on paragraphs and selected words').uncheck();
  await switchTo('Mira');
  await go('#/story/angel-lantern-room/2', '.room .cv');
  await p.locator('.room .cv-para[data-para="4"] .cv-note-btn').click();
  ok('hidden comment shows placeholder', (await p.locator('.para-panel', { hasText: 'Hidden by the author.' }).count()) === 1);
  ok('paragraph comments disabled by author', (await p.locator('.para-panel', { hasText: 'turned off passage comments' }).count()) === 1);
  // Reply notification
  await switchTo('Hollyhock');
  await go('#/notifications', '.notes');
  ok('passage reply notification', (await p.locator('.note', { hasText: 'Passage reply' }).count()) >= 1);
  await p.locator('.note', { hasText: 'Passage reply' }).first().locator('.note__body').click();
  await p.waitForSelector('.para-panel');
  ok('notification deep-links to paragraph thread', (await p.locator('.para-panel .comment.is-highlight').count()) === 1);
  await switchTo('Wren Lantern');
  await go('#/story/angel-lantern-room', '.lp');
  await p.getByRole('tab', { name: 'Moderation' }).click();
  await p.getByLabel('Allow comments on paragraphs and selected words').check();
  await switchTo('Mira');

  // ---------- Library ----------
  await go('#/library', 'main h1');
  ok('currently reading', (await p.locator('.lib-item', { hasText: 'The Angel in the Lantern Room' }).count()) === 1);
  ok('last-read chapter shown', (await p.locator('.lib-item', { hasText: 'Last read: The Window' }).count()) === 1);
  await go('#/story/small-garden-after-rain', '.lp');
  await p.locator('.room-actions summary', { hasText: 'Bookmark story' }).click();
  await p.locator('.mark-menu__panel').getByLabel('Note (optional)').fill('So soft.');
  await p.locator('.mark-menu__panel').getByLabel(/Recommend it publicly/).check();
  await p.locator('.mark-menu__panel').getByRole('button', { name: 'Save bookmark' }).click();
  await go('#/library/bookmarks', 'main h1');
  ok('bookmark in library', (await p.locator('.lib-item', { hasText: 'So soft.' }).count()) === 1);
  await go('#/library/history', 'main h1');
  ok('reading history', (await p.locator('.feed li', { hasText: 'The Window' }).count()) >= 1);
  await go('#/library/collections', 'main h1');
  await p.getByLabel('New collection').fill('Night reading');
  await p.getByLabel('Public').check();
  await p.getByRole('button', { name: 'Create' }).click();
  ok('public collection created', (await p.locator('h2', { hasText: 'Night reading' }).locator('.pill', { hasText: 'Public' }).count()) === 1);
  await go('#/community/popular', 'main h1');
  ok('recommendation in community', (await p.locator('.recs li', { hasText: 'So soft.' }).count()) === 1);
  await go('#/community/activity', 'main h1');
  ok('reader activity feed', (await p.locator('.feed li').count()) >= 3);
  await go('#/community/fandoms', 'main h1');
  await p.getByLabel('Fandom board').selectOption('Frankenstein');
  ok('fandom discussion board', (await p.locator('.thread__title', { hasText: 'Kind monster fics' }).count()) === 1);
  await go('#/library', 'main h1');
  await p.locator('.lib-item', { hasText: 'The Angel in the Lantern Room' }).getByRole('button', { name: 'Remove' }).click();
  ok('remove from library', (await p.locator('.lib-item', { hasText: 'The Angel in the Lantern Room' }).count()) === 0);

  // ---------- Part 4: narrative visual layers ----------
  await go('#/story/angel-lantern-room/1', '.room .cv');
  if (await p.locator('.cv-veil').count()) await p.getByRole('button', { name: 'Lift the veil' }).click();
  ok('flashback paragraphs', (await p.locator('.room .cv-para--fb-sepia').count()) === 2);
  await p.locator('.room .cv-para[data-para="2"]').evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.3));
  await p.waitForTimeout(500);
  ok('flashback tints the stage', (await p.locator('.room .cv-stage--fb-sepia').count()) === 1);
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(400);
  await p.locator('.chapter-nav a', { hasText: 'The Window' }).first().click();
  ok('chapter transition plays', await p.locator('.chapter-cine', { hasText: 'The Window' }).isVisible());
  await p.waitForSelector('.room .cv-title:has-text("The Window")', { timeout: 6000 });
  ok('transition then navigates', (await p.evaluate(() => location.hash)).endsWith('/2'));
  if (await p.locator('.cv-veil').count()) await p.getByRole('button', { name: 'Lift the veil' }).click();
  ok('light layer (candle)', (await p.locator('.room .cv-light--candle.is-active').count()) === 1);
  ok('character reveal element', (await p.locator('.room .cv-character--reveal', { hasText: 'The visitor' }).count()) === 1);
  ok('living words (ink) on Agatha', (await p.locator('.room .cv-fx--ink').innerText()) === 'Agatha.');
  await p.locator('.room .cv-hot', { hasText: 'the alphabet page' }).click();
  ok('hidden detail card', await p.locator('.cv-hot-card', { hasText: "The page from Felix's grammar" }).isVisible());
  // Start watching before scrolling: the flash lasts well under a second.
  const flashWait = p.waitForSelector('.room .cv-int--flash', { state: 'attached', timeout: 4000 }).then(() => true, () => false);
  await p.locator('.room .cv-para[data-para="7"]').evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.3));
  const flashed = await flashWait;
  ok('interruption fires once on reach', flashed);
  await go('#/story/what-the-dust-remembers/1', '.room .cv');
  await p.locator('.room .cv-para[data-para="6"]').evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.3));
  await p.waitForTimeout(300);
  ok('scene cinematic (letterbox)', (await p.locator('.room .cv-cine--letterbox').count()) === 1);
  await p.locator('.room .cv-para[data-para="8"]').evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.3));
  await p.waitForTimeout(500);
  ok('overlay grain active', (await p.locator('.room .cv-ov--grain.is-active').count()) === 1);
  ok('inline glow range', (await p.locator('.room .cv-fx--glow').innerText()) === 'Achilles, they shout');
  await go('#/story/small-garden-after-rain/1', '.room .cv');
  ok('parallax backdrop', (await p.locator('.room .cv-parallax.is-active').count()) === 1);
  // focus mode removes the engine
  await p.locator('.dock').getByRole('button', { name: 'Distraction-free' }).click();
  ok('focus mode drops layers/effects', (await p.locator('.room .cv-parallax, .room .cv-light, .room .cv-fx, .room canvas').count()) === 0);
  await p.locator('.dock').getByRole('button', { name: 'Immersive' }).click();

  // Atelier: attach to selected words and to the chapter opening
  await go('#/atelier/small-garden-after-rain', '.atelier');
  await p.getByRole('button', { name: /Narrative layers/ }).click();
  await p.waitForSelector('.atelier__stage .cv-para');
  await selectWords('.atelier__stage', 5, 'bonnetless');
  await p.getByRole('button', { name: 'Attach a visual to these words' }).click();
  ok('range target preselected', (await p.getByLabel('Attached to').inputValue()) === 'range');
  await p.getByLabel('Living words effect').selectOption('tremble');
  await p.getByRole('button', { name: 'Save layer' }).click();
  const saved = await p.evaluate(() => (JSON.parse(localStorage.getItem('kindly.design.v1') || '{}')['small-garden-after-rain']?.layers ?? []).find((l) => l.range?.quote === 'bonnetless'));
  ok('range layer saved', saved?.kind === 'inline' && saved?.inlineEffect === 'tremble');
  ok('preview shows living words', (await p.locator('.atelier__stage .cv-fx--tremble', { hasText: 'bonnetless' }).count()) === 1);
  await p.getByRole('button', { name: '+ Chapter opening' }).click();
  await p.getByLabel('Cinematic style').selectOption('iris');
  await p.getByLabel('Title text (optional)').fill('Pemberley, after rain');
  await p.getByRole('button', { name: 'Save layer' }).click();
  ok('opening cinematic listed', (await p.locator('.layer-row', { hasText: 'Chapter opening' }).count()) === 1);
  await go('#/story/small-garden-after-rain/1', '.room .cv');
  ok('opening cinematic plays in reader', (await p.locator('.room .cv-cine--iris', { hasText: 'Pemberley, after rain' }).count()) === 1);

  // Reduced motion: no story events
  const rm = await b.newContext({ reducedMotion: 'reduce' });
  const r = await rm.newPage();
  await r.goto(base + '#/story/what-the-dust-remembers/1');
  await r.waitForSelector('.cv-text p');
  await r.locator('.cv-para[data-para="8"]').evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.3));
  await r.waitForTimeout(300);
  ok('reduced motion: no cinematic/interruption', (await r.locator('.cv-cine, .cv-int').count()) === 0);
  await rm.close();

  // Mobile
  await p.setViewportSize({ width: 375, height: 760 });
  await go('#/stacks', '.volume');
  ok('mobile drawer button', await p.locator('.drawer-btn').isVisible());
  await p.locator('.drawer-btn').click();
  ok('drawer has main links', (await p.locator('.drawer > nav a').count()) === (await p.locator('.site-nav a').count()) && (await p.locator('.drawer > nav a').count()) >= 6 && (await p.locator('.drawer .user-menu__links a').count()) === 5);
  R.push('DEBUG drawer=' + (await p.locator('.drawer').count()) + ' expanded=' + (await p.locator('.drawer-btn').getAttribute('aria-expanded')) + ' hash=' + (await p.evaluate(() => location.hash)) + ' links=' + JSON.stringify(await p.locator('.drawer .user-menu__links a').allInnerTexts()));
  R.push('DEBUG2 ' + await p.evaluate(async () => { const a = [...document.querySelectorAll('.drawer .user-menu__links a')].find((x) => x.textContent.includes('Inbox')); const r1 = a.getBoundingClientRect(); await new Promise((r) => setTimeout(r, 500)); return 'connected=' + a.isConnected + ' rect=' + JSON.stringify(r1) + ' vh=' + innerHeight + ' scroll=' + scrollY; }));
  await p.locator('.drawer').getByRole('menuitem', { name: /^Inbox/ }).click({ timeout: 5000 });
  await p.waitForSelector('.inbox');
  for (const h of ['', '#/library', '#/following', '#/inbox/cv-demo-welcome', '#/notifications', '#/profile', '#/community', '#/story/angel-lantern-room/2']) {
    await go(h, 'main');
    await p.waitForTimeout(400);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    // On failure, name the deepest element whose removal fixes the overflow.
    const culprit = over > 1 ? await p.evaluate(() => {
      const o = () => document.documentElement.scrollWidth - innerWidth;
      let hit = '';
      for (const el of document.querySelectorAll('body *')) {
        const d = el.style.display;
        el.style.display = 'none';
        if (o() <= 1) hit = `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className).trim().split(/\s+/).join('.')}`;
        el.style.display = d;
      }
      return hit;
    }) : '';
    ok(`mobile no overflow ${h || 'archive'}`, over <= 1, `${over} ${culprit}`);
  }
  await p.locator('.room .cv-para[data-para="4"] .cv-note-btn').click();
  ok('mobile paragraph panel', await p.locator('.para-panel').isVisible());
  await p.screenshot({ path: shot('m-para.png') });
  await p.setViewportSize({ width: 1360, height: 900 });
  await go('#/story/angel-lantern-room/2', '.room .cv');
  if (await p.locator('.cv-veil').count()) await p.getByRole('button', { name: 'Lift the veil' }).click();
  await p.locator('.room .cv-para[data-para="4"] .cv-note-btn').click();
  await p.locator('.room .cv-para[data-para="4"]').evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 140));
  await p.waitForTimeout(1500);
  await p.screenshot({ path: shot('para-panel.png') });
  await go('#/profile', '.profile__head');
  await p.screenshot({ path: shot('profile.png') });
  await go('#/inbox/cv-demo-welcome', '.messages');
  await p.screenshot({ path: shot('inbox.png') });
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 8).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();










