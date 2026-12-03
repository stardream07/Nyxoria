// The fandom library: the curated fandoms, ships and tags, ship-name search everywhere,
// readers adding their own fandoms, ships and ship names, and profile fandoms and ships.
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const base = process.env.E2E_BASE || 'http://localhost:4173/';
const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const b = await chromium.launch();
const errors = [];
const root = fileURLToPath(new URL('../../', import.meta.url));

try {
  // The seed file keeps its cleaning promises.
  const seed = await readFile(`${root}src/content/fandomSeed.ts`, 'utf8');
  ok('typo fixed', !seed.includes("'Miyaa") && seed.includes("'Miya Atsumu/Miya Osamu'"));
  ok('adult/parent-figure pairing not pre-filled', !/'Tony Stark\/Peter Parker/.test(seed) && seed.includes("'Peter Parker & Tony Stark = Irondad'"));
  ok('ratings are not tags', !/'(General Audiences|Teen And Up Audiences)'/.test(seed.split('SEED_TAG_GROUPS')[1]));

  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon/.test(m.text())) errors.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  const go = async (h) => { await p.goto(base + h); await p.waitForTimeout(500); };

  // ---- Library
  await go('#/fandoms');
  const lede = await p.locator('.library__head .lede').innerText();
  ok('library counts its fandoms', /^2\d\d fandoms/.test(lede), lede.slice(0, 20));
  const shelves = await p.locator('.library__wing h2').allTextContents();
  ok('shelves in order', shelves.map((s) => s.replace(/\s*\d+$/, '')).join('|') === 'Anime & Manga|Web novels, manhwa and donghua|Books & Literature|TV & Web Series|Movies & Animation|Video Games|Music & RPF|Classics|Other', shelves.join('|'));
  const anime = p.locator('.library__wing', { hasText: 'Anime & Manga' });
  ok('long shelves start short', (await anime.locator('.spine').count()) === 24);
  await anime.getByRole('button', { name: /Show all 41/ }).click();
  ok('show all opens the shelf', (await anime.locator('.spine').count()) === 41);
  ok('existing names kept, AO3 name as alias', (await p.locator('.spine', { hasText: 'Demon Slayer' }).count()) === 1);
  await p.getByLabel('Search fandoms').fill('Kimetsu');
  ok('search by other name', (await p.locator('.spine__name').allTextContents()).join() === 'Demon Slayer');
  await p.getByLabel('Search fandoms').fill('drarry');
  ok('search by ship name', (await p.locator('.spine').innerText()).includes('Drarry: Draco Malfoy/Harry Potter'));
  await p.getByLabel('Search fandoms').fill('Castiel');
  ok('search by character', (await p.locator('.spine__name').allTextContents()).includes('Supernatural'));

  // ---- A fandom page lists ships with their names; merged duplicates.
  await go('#/fandom/Haikyuu!!');
  ok('ships listed', (await p.locator('.fandom-list', { hasText: 'Ships' }).locator('li').count()) === 12);
  ok('ship names shown', (await p.locator('.tag--romantic', { hasText: 'Hinata Shouyou/Kageyama Tobio' }).innerText()).includes('KageHina'));
  ok('characters come from ships', (await p.locator('.fandom-list', { hasText: 'Characters' }).innerText()).includes('Kozume Kenma'));
  await go('#/fandom/My Hero Academia');
  ok('reversed duplicates kept once', (await p.locator('.tag--romantic', { hasText: /Kirishima Eijirou\/Bakugou Katsuki|Bakugou Katsuki\/Kirishima Eijirou/ }).count()) === 1);
  await go('#/fandom/BBC Merlin');
  ok('BBC Merlin merged into Merlin (TV)', (await p.locator('.fandom-page h1').textContent()) === 'Merlin (TV)');
  await go('#/fandom/Game of Thrones (TV)');
  ok('HotD ship moved out of GoT', (await p.locator('.fandom-list', { hasText: 'Ships' }).innerText()).includes('Rhaenyra') === false);

  // Readers name a listed ship, and add a new one with a name.
  await go('#/fandom/Haikyuu!!');
  const ships = p.locator('.fandom-list', { hasText: 'Ships' });
  await ships.getByLabel('New relationship').fill('Hinata Shouyou/Oikawa Tooru');
  await ships.getByLabel('Ship name (optional)').fill('OiHina');
  await ships.getByRole('button', { name: 'Add' }).click();
  await p.waitForTimeout(200);
  ok('name an existing ship', (await p.locator('.tag--romantic', { hasText: 'Hinata Shouyou/Oikawa Tooru' }).innerText()).includes('OiHina'));
  await ships.getByLabel('New relationship').fill('Kenma');
  await ships.getByRole('button', { name: 'Add' }).click();
  ok('a ship needs A/B or A & B', (await ships.locator('.form-error').innerText()).includes('"A/B"'));
  await ships.getByLabel('New relationship').fill('Hinata Shouyou & Kozume Kenma');
  await ships.getByLabel('Ship name (optional)').fill('');
  await ships.getByRole('button', { name: 'Add' }).click();
  await p.waitForTimeout(200);
  ok('add a platonic ship', (await p.locator('.tag--platonic', { hasText: 'Hinata Shouyou & Kozume Kenma' }).count()) === 1);
  const local = await p.evaluate(() => JSON.parse(localStorage.getItem('kindly.fandoms.v1') || '{}'));
  ok('saved on this device', local['haikyuu!!']?.shipNames?.['Hinata Shouyou/Oikawa Tooru']?.includes('OiHina'));

  // ---- Add a whole fandom with its shelf, characters and ships.
  await go('#/fandoms');
  await p.getByRole('button', { name: '+ Add a fandom' }).click();
  const form = p.locator('form.add-fandom');
  await form.getByLabel('Name', { exact: true }).fill('Harry Potter - J. K. Rowling');
  await form.getByRole('button', { name: 'Add to the library' }).click();
  ok('duplicate by other name refused', (await form.locator('.form-error').innerText()).includes('"Harry Potter" is already in the library (as another name)'));
  await form.getByLabel('Name', { exact: true }).fill('Lockwood & Co.');
  await form.getByRole('button', { name: 'Add to the library' }).click();
  ok('shelf required', (await form.locator('.form-error').innerText()).includes('Choose a shelf'));
  await form.getByLabel('Shelf').selectOption({ label: 'A shelf of my own…' });
  await form.getByLabel("Your shelf's name").fill('Audio and TV mysteries');
  await form.getByLabel('Characters (comma separated)').fill('Lucy Carlyle, Anthony Lockwood');
  await form.getByLabel('Relationship', { exact: true }).first().fill('Lucy Carlyle/Anthony Lockwood');
  await form.getByLabel('Ship name', { exact: true }).first().fill('Lockwood/Lucy');
  await form.getByRole('button', { name: '+ Another ship' }).click();
  await form.getByLabel('Relationship', { exact: true }).nth(1).fill('George Karim & Anthony Lockwood');
  await form.getByRole('button', { name: 'Add to the library' }).click();
  await p.waitForSelector('.fandom-page h1');
  await p.waitForTimeout(300);
  ok('new fandom page', (await p.locator('.fandom-page h1').textContent()) === 'Lockwood & Co.' && (await p.locator('.fandom-page .eyebrow').textContent()) === 'Audio and TV mysteries');
  ok('its ships and names', (await p.locator('.tag--romantic').innerText()).includes('Lockwood/Lucy') && (await p.locator('.tag--platonic').count()) === 1);
  ok('characters from ships added', (await p.locator('.fandom-list', { hasText: 'Characters' }).innerText()).includes('George Karim'));
  await go('#/fandoms');
  ok('own shelf in the library', (await p.locator('.library__wing h2', { hasText: 'Audio and TV mysteries' }).count()) === 1 && (await p.locator('.spine--local', { hasText: 'Lockwood' }).count()) === 1);

  // ---- Write: ship names in the picker; Enter on a ship name picks the ship.
  await go('#/write/new');
  await p.getByLabel('Search Fandoms').fill('Kimetsu');
  ok('fandom picker finds other names', (await p.locator('.picker .chip').allTextContents()).join() === 'Demon Slayer');
  await p.getByLabel('Search Fandoms').fill('Harry Potter');
  await p.locator('.picker .chip', { hasText: 'Harry Potter' }).first().click();
  await p.getByRole('button', { name: 'Next →' }).click();
  await p.getByLabel('Search Relationships').fill('wolfstar');
  ok('picker shows the ship name', (await p.locator('.picker .chip', { hasText: 'Sirius Black/Remus Lupin' }).innerText()).includes('Wolfstar'));
  await p.getByLabel('Search Relationships').press('Enter');
  ok('Enter on a ship name picks the ship', (await p.locator('.picker__chosen', { hasText: 'Sirius' }).innerText()).includes('Sirius Black/Remus Lupin'));
  await p.getByLabel('Search Tags').fill('Coffee Shops');
  ok('seed tags offered', (await p.locator('.picker .chip', { hasText: 'Alternate Universe - Coffee Shops & Cafés' }).count()) === 1);
  await p.getByLabel('Search Tags').fill('hurt/comfort');
  ok('no duplicate tags', (await p.locator('.picker .chip', { hasText: /^Hurt\/Comfort$/i }).count()) === 1);

  // ---- Archive search finds a story by its ship name.
  await go('#/stacks?q=patrochilles');
  await p.waitForTimeout(300);
  const found = await p.locator('.shelf .volume .volume__title').allTextContents();
  ok('archive search by ship name', found.length === 1, found.join(','));
  await go('#/stacks?q=johnlock');
  await p.waitForTimeout(300);
  ok('a romantic ship name does not match a platonic story', (await p.locator('.shelf .volume').count()) === 0);

  // ---- Profile: your fandoms and favourite ships.
  await go('#/author/me');
  await p.getByRole('button', { name: /Edit profile/ }).click();
  await p.getByLabel('Search Your fandoms').fill('Supernatural');
  await p.getByLabel('Search Your fandoms').press('Enter');
  await p.getByLabel('Search Favourite ships').fill('Destiel');
  await p.getByLabel('Search Favourite ships').press('Enter');
  await p.getByLabel('Search Favourite ships').fill('Cas & Jack');
  await p.getByLabel('Search Favourite ships').press('Enter');
  await p.waitForTimeout(200);
  const fav = p.locator('section[aria-labelledby="fav-ships"]');
  ok('favourite ships on the profile', (await fav.innerText()).includes('Dean Winchester/Castiel · Destiel') && (await fav.innerText()).includes('Cas & Jack'));
  ok('profile fandom listed', (await p.locator('.profile__side .tag--fandom', { hasText: 'Supernatural' }).count()) === 1);
  const d = await p.evaluate(() => JSON.parse(localStorage.getItem('kindly.social.v3') || '{}'));
  ok('saved to the profile', d.users.me.ships.includes('Dean Winchester/Castiel') && d.users.me.fandoms.includes('Supernatural'));
  await ctx.close();
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
await b.close();
