// Hidden rooms (found by exploring and reading, saved per profile) and curated shelves as their own pages.
import { chromium } from 'playwright';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const open = async (opts = {}) => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, ...opts });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  return { ctx, p };
};
const go = async (p, hash, sel = 'main h1') => {
  await p.goto(base + hash);
  await p.waitForSelector(sel);
  await p.waitForTimeout(450);
};
const h1 = (p) => p.locator('main h1').first().textContent();
const social = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('kindly.social.v3') || '{}'));
/** Edits the saved social database, then reloads so the app reads it (a hash-only goto keeps the old state). */
const editDB = async (p, fn, arg) => {
  await p.evaluate(([src, a]) => {
    const db = JSON.parse(localStorage.getItem('kindly.social.v3'));
    new Function('db', 'a', src)(db, a);
    localStorage.setItem('kindly.social.v3', JSON.stringify(db));
    // Who is signed in follows the session, so keep it in step with db.current.
    localStorage.setItem('kindly.session.v1', JSON.stringify({ userId: db.current }));
  }, [fn, arg]);
  await p.reload();
  await p.waitForSelector('main h1');
};
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** Reads a public-domain book to its last page the way a reader would: scroll every chapter to the end. */
async function finishBook(p, id, chapters) {
  for (let n = 1; n <= chapters; n++) {
    await go(p, `#/story/${id}/${n}`, '.room .cv-title');
    if (await p.locator('.cv-veil').count()) await p.getByRole('button', { name: 'Lift the veil' }).click();
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(300);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForFunction(
      ([sid, i]) => {
        const db = JSON.parse(localStorage.getItem('kindly.social.v3') || '{}');
        return (db.library?.[db.current]?.progress?.[sid]?.done?.length ?? 0) >= i;
      },
      [id, n],
      { timeout: 4000 },
    );
  }
}

try {
  const { ctx, p } = await open();

  // A locked room shows only its riddle.
  await go(p, '#/room/lantern');
  ok('locked room says so', (await h1(p)) === 'This door does not open yet');
  ok('locked room shows its riddle', /lantern that flickers/i.test(await p.locator('.room-locked__riddle').textContent()));
  ok('locked room keeps its name secret', !(await p.locator('main').innerText()).includes("Lamplighter's Room"));
  await go(p, '#/room/nowhere');
  ok('unknown room is a blank wall', (await h1(p)) === 'No room by that name');

  // The Lamplighter's Room: a lantern on the Threshold that keyboards can reach.
  await go(p, '#/');
  const lamp = p.getByRole('link', { name: 'A lantern flickers', exact: true });
  ok('flickering lantern is on the Threshold', await lamp.isVisible());
  ok('journey has no discoveries yet', (await p.locator('.journey').innerText()).includes('Hidden rooms') === false);
  await lamp.focus();
  ok('lantern takes keyboard focus', await p.evaluate(() => document.activeElement?.classList.contains('lantern-door')));
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => location.hash === '#/room/lantern');
  await p.waitForSelector('main h1');
  await p.waitForTimeout(450);
  ok('room opens', (await h1(p)) === "The Lamplighter's Room");
  ok('toast announces the find', /You found a hidden room/.test(await p.locator('.toasts').innerText()));
  ok('no "step inside" link when already inside', (await p.locator('.toast__link').count()) === 0);
  const quiet = await p.locator('.book-row > li').count();
  ok('room has a shelf of quiet volumes', quiet > 0 && quiet <= 6, String(quiet));
  ok('quiet shelf counts readers', /reader/.test(await p.locator('.book-row').innerText()));
  let db = await social(p);
  ok('discovery saved to the profile', typeof db.library?.me?.discoveries?.lantern === 'number');
  await p.reload();
  await p.waitForSelector('main h1');
  ok('room stays open after reload', (await h1(p)) === "The Lamplighter's Room");
  ok('room page has a way out', (await p.locator('.doorways a[href="#/"]').count()) === 1);

  // Going back through the lantern again doesn't announce a second time.
  await go(p, '#/');
  ok('found lantern is labelled with its room', await p.getByRole('link', { name: "A lantern flickers: the Lamplighter's Room" }).isVisible());
  ok('journey lists discoveries', (await p.locator('.journey').innerText()).includes('Hidden rooms found: 1 of 3'));
  const toastsBefore = await p.locator('.toast').count();
  await p.locator('.lantern-door').click();
  await p.waitForFunction(() => location.hash === '#/room/lantern');
  await p.waitForTimeout(300);
  ok('no second announcement', (await p.locator('.toast').count()) === toastsBefore);

  // My Library → Discoveries.
  await go(p, '#/library/discoveries');
  ok('discoveries tab exists', (await p.locator('.tabs a[aria-current="page"]').textContent()) === 'Discoveries');
  ok('discoveries count', (await p.locator('.discoveries .hint').first().textContent()).startsWith('1 of 3 hidden rooms found'));
  ok('found room links in', (await p.locator('.discovery a[href="#/room/lantern"]').count()) === 1);
  ok('hidden room shows only its riddle', (await p.locator('.discovery--hidden').count()) === 2 && (await p.locator('.discovery--hidden', { hasText: 'rare books' }).count()) === 1 && !(await p.locator('.discoveries').innerText()).includes('Gothic Stair') && !(await p.locator('.discoveries').innerText()).includes('Alcove'));

  // The Gothic Stair: finish three public-domain books.
  await go(p, '#/room/gothic-stair');
  ok('stair locked at first', (await h1(p)) === 'This door does not open yet');
  ok('stair shows progress', /finished 0 of 3/.test(await p.locator('.room-locked__door').innerText()));
  await go(p, '#/wing/rare');
  ok('rare wing hints at the stair', (await p.locator('.stair-hint a').textContent()) === 'A narrow door behind the oldest shelves');
  await finishBook(p, 'the-happy-prince', 1);
  await finishBook(p, 'the-gift-of-the-magi', 1);
  await go(p, '#/room/gothic-stair');
  ok('progress counts finished books', /finished 2 of 3/.test(await p.locator('.room-locked__door').innerText()));
  await finishBook(p, 'the-masque-of-the-red-death', 1);
  await p.waitForFunction(() => /Gothic Stair/.test(document.querySelector('.toasts')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {});
  ok('finishing the third book announces the stair', /You found a hidden room: The Gothic Stair/.test(await p.locator('.toasts').innerText()));
  ok('stair toast links inside', (await p.locator('.toast__link[href="#/room/gothic-stair"]').count()) === 1);
  await p.locator('.toast__link[href="#/room/gothic-stair"]').click();
  await p.waitForFunction(() => location.hash === '#/room/gothic-stair');
  ok('toast link closes the toast', (await p.locator('.toast__link').count()) === 0);
  db = await social(p);
  ok('stair saved', typeof db.library?.me?.discoveries?.['gothic-stair'] === 'number');
  await go(p, '#/room/gothic-stair');
  ok('stair opens', (await h1(p)) === 'The Gothic Stair');
  const stair = await p.locator('.book-row').innerText();
  ok('stair shelves gothic books', stair.includes('The Fall of the House of Usher') && stair.includes('The Angel in the Lantern Room'));
  ok('stair skips gentle books', !stair.includes('Small Garden') && !stair.includes('The Gift of the Magi'));
  ok('stair lists the books that opened it', (await p.locator('#stair-read + .old-hands li').count()) === 3);
  await go(p, '#/wing/rare');
  ok('rare wing door now named', (await p.locator('.stair-hint a').textContent()) === 'Down the Gothic Stair');

  // Discoveries belong to a profile: another reader's labyrinth is still closed.
  await go(p, '#/room/lantern');
  await editDB(p, "db.current = 'wren';");
  ok('other profile: room still locked', (await h1(p)) === 'This door does not open yet');
  await go(p, '#/room/gothic-stair');
  ok('other profile: stair still locked', /finished 0 of 3/.test(await p.locator('.room-locked__door').innerText()));

  // Curated shelves: a public collection has a page of its own.
  await go(p, '#/wing/collections');
  await p.getByRole('link', { name: 'Gentle horrors' }).click();
  await p.waitForFunction(() => location.hash === '#/shelf/col-demo-1');
  await p.waitForSelector('.shelf-page h1');
  await p.waitForTimeout(450);
  ok('shelf page opens', (await h1(p)) === 'Gentle horrors');
  ok('shelf shows its books', (await p.locator('.book-row > li').count()) === 2);
  ok('shelf credits its keeper', /kept by/.test(await p.locator('.shelf-page__keeper').innerText()));
  ok('keeper may edit (wren owns it)', (await p.locator('.shelf-page__keeper a[href="#/library/collections"]').count()) === 1);
  ok('shelf leads back to curated shelves', (await p.locator('.doorways a[href="#/wing/collections"]').count()) === 1);
  await editDB(p, "db.current = 'me'; db.collections.find((c) => c.id === 'col-demo-1').isPublic = false;");
  await go(p, '#/shelf/col-demo-1');
  ok('private shelf hidden from others', (await h1(p)) === "That shelf isn't here");
  ok('not keeper: no edit link', (await p.locator('.shelf-page__keeper').count()) === 0);
  await go(p, '#/shelf/missing');
  ok('missing shelf handled', (await h1(p)) === "That shelf isn't here");
  await ctx.close();

  // Phones: the lantern is still there and nothing spills sideways.
  {
    const { ctx: m, p: q } = await open({ viewport: { width: 375, height: 760 } });
    await go(q, '#/');
    const box = await q.locator('.lantern-door').boundingBox();
    ok('phone: lantern visible on screen', !!box && box.x >= 0 && box.x + box.width <= 375, JSON.stringify(box));
    ok('phone: lantern tap target', !!box && box.width >= 40 && box.height >= 44, JSON.stringify(box));
    ok('phone: threshold no overflow', (await overflow(q)) <= 0);
    await go(q, '#/room/gothic-stair');
    ok('phone: locked room no overflow', (await overflow(q)) <= 0);
    await q.locator('.lantern-door').count();
    await go(q, '#/');
    await q.locator('.lantern-door').click();
    await q.waitForFunction(() => location.hash === '#/room/lantern');
    await q.waitForSelector('main h1');
    await q.waitForTimeout(450);
    ok('phone: room no overflow', (await overflow(q)) <= 0);
    await go(q, '#/library/discoveries');
    ok('phone: library tabs no overflow', (await overflow(q)) <= 0);
    await m.close();
  }

  // Reduced motion: the lantern stops guttering but can still be found.
  {
    const { ctx: r, p: q } = await open({ reducedMotion: 'reduce' });
    await go(q, '#/');
    ok('reduced motion: lantern still there', await q.getByRole('link', { name: 'A lantern flickers', exact: true }).isVisible());
    const anim = await q.evaluate(() => getComputedStyle(document.querySelector('.lantern-door .lantern__flame')).animationName);
    ok('reduced motion: flame still', anim === 'none' || /^none/.test(anim), anim);
    await r.close();
  }
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
