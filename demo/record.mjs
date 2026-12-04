// Records the Nyxoria demo video (1280×720, captions on screen, no audio) and writes demo/SCRIPT.md with the
// real timing of every scene, so the narration always matches the recording.
//
//   npm run dev -- --port 4173          (in one terminal)
//   node demo/record.mjs                (in another; DEMO_BASE=<url> to record another host)
//
// The video is saved to DEMO_OUT (default: <Desktop>/nyxoria-demo/nyxoria-demo.webm), outside the repo.
import { chromium } from 'playwright';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = process.env.DEMO_BASE || 'http://localhost:4173/';
const here = dirname(fileURLToPath(import.meta.url));
const desktop = [join(homedir(), 'OneDrive', 'Documents', 'Desktop'), join(homedir(), 'Desktop')];
const out = process.env.DEMO_OUT || join(desktop[0], 'nyxoria-demo', 'nyxoria-demo.webm');
const W = 1280;
const H = 720;

const tmp = await mkdtemp(join(tmpdir(), 'nyx-video-'));
const b = await chromium.launch();

// Warm the server up in an unrecorded tab, so the video doesn't open on a blank page while modules compile.
{
  const warm = await b.newContext({ viewport: { width: W, height: H } });
  await warm.addInitScript(() => localStorage.setItem('kindly.entrance.v1', '1'));
  const wp = await warm.newPage();
  for (const h of ['#/', '#/library', '#/story/angel-lantern-room/1', '#/atelier/what-the-dust-remembers', '#/stats', '#/gallery', '#/babel/lx-gege']) {
    await wp.goto(base + h).catch(() => {});
    await wp.waitForSelector('main', { timeout: 30000 }).catch(() => {});
    await wp.waitForTimeout(600);
  }
  await warm.close();
}

const ctx = await b.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: tmp, size: { width: W, height: H } }, acceptDownloads: true });

// A caption bar and a visible pointer, kept across reloads.
await ctx.addInitScript(() => {
  localStorage.setItem('kindly.prefs.v2', localStorage.getItem('kindly.prefs.v2') || JSON.stringify({ librarian: false }));
  const css = `
    #demo-cap{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147483647;max-width:min(1000px,92vw);
      padding:12px 22px 13px;background:rgba(14,11,20,.9);color:#f4ecdc;border-left:3px solid #e9c37c;border-radius:3px;
      font:500 21px/1.35 "EB Garamond",Georgia,serif;box-shadow:0 12px 30px -12px #000;pointer-events:none;transition:opacity .35s}
    #demo-cap:empty{opacity:0}
    #demo-cursor{position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;z-index:2147483646;
      background:rgba(233,195,124,.35);border:2px solid #e9c37c;pointer-events:none;transition:transform .55s cubic-bezier(.3,.7,.3,1);
      box-shadow:0 0 14px rgba(233,195,124,.7)}
    #demo-card{position:fixed;inset:0;z-index:2147483647;display:grid;place-content:center;text-align:center;gap:14px;
      background:radial-gradient(circle at 50% 40%,#2a1f35,#0d0a12 70%);color:#f4ecdc;font-family:"Cormorant Garamond",Georgia,serif}
    #demo-card h1{font-size:96px;font-weight:500;margin:0;letter-spacing:.02em}
    #demo-card p{margin:0;font-size:26px}#demo-card small{font:16px system-ui,sans-serif;opacity:.8;letter-spacing:.06em}`;
  const mount = () => {
    if (document.getElementById('demo-cap')) return;
    const s = document.createElement('style');
    s.textContent = css;
    document.head.appendChild(s);
    const cap = document.createElement('div');
    cap.id = 'demo-cap';
    cap.textContent = sessionStorage.getItem('demo-cap') || '';
    const cur = document.createElement('div');
    cur.id = 'demo-cursor';
    const pos = (sessionStorage.getItem('demo-cur') || '640,360').split(',');
    cur.style.transform = `translate(${pos[0]}px,${pos[1]}px)`;
    document.body.append(cap, cur);
  };
  window.__cap = (t) => { sessionStorage.setItem('demo-cap', t); mount(); document.getElementById('demo-cap').textContent = t; };
  window.__cursor = (x, y) => { sessionStorage.setItem('demo-cur', `${x},${y}`); mount(); document.getElementById('demo-cursor').style.transform = `translate(${x}px,${y}px)`; };
  window.__card = (html) => { mount(); const c = document.createElement('div'); c.id = 'demo-card'; c.innerHTML = html; document.body.appendChild(c); };
  document.addEventListener('DOMContentLoaded', mount);
});

const tVideo = Date.now();
const p = await ctx.newPage();
// The recording starts with the tab, so open on the site's night colour instead of a white page.
await p.setContent('<body style="margin:0;background:#0d0a12"></body>');
p.on('dialog', (d) => d.accept());
// A stuck step should cost seconds of video, not minutes.
p.setDefaultTimeout(10000);
const wait = (ms) => p.waitForTimeout(ms);
const cap = (t) => p.evaluate((x) => window.__cap(x), t);
const go = async (h, sel = 'main') => { await p.goto(base + h); await p.waitForSelector(sel); await wait(500); };
/** Moves the visible pointer to an element, then clicks it. */
async function click(loc, pause = 350) {
  await loc.scrollIntoViewIfNeeded();
  const box = await loc.boundingBox();
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  await p.evaluate(([a, c]) => window.__cursor(a, c), [x, y]);
  await p.mouse.move(x, y, { steps: 14 });
  await wait(pause + 250);
  await loc.click();
}
async function type(loc, text) {
  await click(loc, 150);
  await loc.pressSequentially(text, { delay: 28 });
}
/** Smooth scroll of the page (or a scrolling element). */
async function scroll(by, ms = 1400, sel) {
  await p.evaluate(([d, s]) => {
    const el = s ? document.querySelector(s) : null;
    (el ?? window).scrollBy({ top: d, behavior: 'smooth' });
  }, [by, sel]);
  await wait(ms);
}

/** Each scene: what it shows, the caption, and lines to read aloud (about 2.3 words a second). */
const scenes = [
  {
    title: 'The Threshold',
    caption: 'Nyxoria: a fan fiction archive laid out as a twilight labyrinth of books.',
    say: 'This is Nyxoria, a fan fiction archive built as a twilight labyrinth of books. A candlelit door opens once, and you can skip it. Each corridor is a wing: fandoms, genres, new arrivals, rare books.',
    run: async () => {
      await p.goto(base + '#/');
      await wait(4200);
      await p.waitForSelector('main h1');
      await scroll(380, 1800);
      await p.mouse.move(400, 420, { steps: 10 });
      await wait(900);
      await scroll(-380, 1200);
    },
  },
  {
    title: 'Sign in',
    caption: 'Demo sign-in: judges use judge / kiroween. Accounts live in this browser, passwords as salted hashes.',
    say: 'Anyone can read as a guest. To leave your name on kudos, comment or write, you sign in. Judges have their own account on the sign-in card.',
    run: async () => {
      await click(p.locator('.header-signin'));
      await p.waitForSelector('.ledger__form');
      await wait(900);
      // Lift the judge card above the caption band before using it.
      await scroll(220, 700);
      await click(p.locator('.ledger__judges li', { hasText: 'judge' }).getByRole('button', { name: 'Fill in' }));
      await wait(500);
      await click(p.getByRole('button', { name: 'Sign in', exact: true }));
      await wait(1300);
    },
  },
  {
    title: 'Chapter tracker',
    caption: 'From our problem statement: “take me to the newest chapter I haven’t read.”',
    say: 'Readers asked for a chapter tracker. A new chapter came out since I last read this, so my library says so, and one click opens it.',
    run: async () => {
      await go('#/library', '.lib-item');
      await wait(900);
      const item = p.locator('.lib-item', { hasText: 'Tea for the Recently Deceased' });
      await p.mouse.move(700, 300, { steps: 8 });
      await wait(700);
      await click(item.getByRole('link', { name: 'Continue at chapter 2' }));
      await p.waitForSelector('.cv-text p');
      await wait(1600);
      await scroll(500, 1500);
    },
  },
  {
    title: 'A dressed story',
    caption: 'Writers dress their stories: palettes, veils, effects, mood shifts. Readers can always set it aside.',
    say: 'Here’s a story dressed by its writer. The chapter opens behind a veil, light drifts across the page, and the mood shifts as you read. One switch turns it into plain, distraction-free text, and back again.',
    run: async () => {
      await go('#/story/angel-lantern-room/1', '.cv-veil__btn');
      await wait(1200);
      await click(p.locator('.cv-veil__btn'));
      await wait(1500);
      await scroll(520, 2200);
      await scroll(420, 2000);
      await click(p.getByRole('group', { name: 'Reading mode' }).getByRole('button', { name: 'Distraction-free' }));
      await wait(2300);
      await click(p.getByRole('group', { name: 'Reading mode' }).getByRole('button', { name: 'Immersive' }));
      await wait(1500);
    },
  },
  {
    title: 'Kudos',
    caption: 'Kudos with names, and AO3-style counts on every work.',
    say: 'At the end of a chapter readers leave kudos, and the author is notified. Every work shows its words, kudos, bookmarks and hits.',
    run: async () => {
      const k = p.locator('.room__foot .kudos');
      await k.scrollIntoViewIfNeeded();
      await wait(800);
      await click(k.getByRole('button', { name: /Leave kudos/ }));
      await wait(1600);
      await go('#/story/angel-lantern-room', '.room-begin');
      await wait(2000);
    },
  },
  {
    title: 'The Atelier',
    caption: 'Suggestions are previewed on a copy and labelled. Nothing changes a writer’s work until they accept it.',
    say: 'In the Atelier, writers can ask for help. Here the rule-based helper suggests a look. Every suggestion is labelled, previewed on a copy, and accepted or rejected one by one, with undo.',
    run: async () => {
      await go('#/atelier/what-the-dust-remembers', '.atelier');
      await wait(900);
      await type(p.getByLabel(/Describe the world/), 'Dusty, faded, like a memory');
      await wait(300);
      await click(p.getByRole('button', { name: 'Suggest a visual identity' }));
      const review = p.locator('section.review[aria-label="Suggested identity"]');
      await review.waitFor();
      await wait(1500);
      await click(review.getByRole('button', { name: 'Preview Palette, type and effect' }));
      await wait(2200);
      await click(review.getByRole('button', { name: 'Accept Palette, type and effect' }));
      await wait(1300);
      if (await review.count()) await click(review.getByRole('button', { name: 'Reject all' }));
      await wait(1000);
    },
  },
  {
    title: 'Glossary notes',
    caption: 'Glossary notes: writers explain words like 형 (hyung), linked to the Babel Cabinet.',
    say: 'Writers can explain words readers may not know. The Atelier finds Babel Cabinet words in the story. Readers then tap the word for the note, in either reading mode.',
    run: async () => {
      await go('#/atelier/dreams', '.atelier');
      await click(p.getByRole('button', { name: /Glossary notes/ }));
      await p.waitForSelector('.glossary-tool');
      await wait(1000);
      await click(p.locator('.glossary-tool__found li', { hasText: 'Hyung' }).getByRole('button', { name: 'Start from the cabinet' }));
      await wait(1300);
      await click(p.getByRole('button', { name: 'Add note' }));
      await wait(800);
      await go('#/story/dreams/1', '.cv-gloss');
      const word = p.locator('.cv-gloss').first();
      await word.scrollIntoViewIfNeeded();
      await wait(800);
      await click(word);
      await wait(2600);
    },
  },
  {
    title: 'Writer statistics',
    caption: 'Hits per chapter, entire-work views counted apart, downloads, and how many readers finished.',
    say: 'Writers asked where readers stop. Switching to the demo writer Wren: hits per chapter, entire-work views counted apart, downloads, and where readers drop off.',
    run: async () => {
      // Leave the reader first, so an open glossary note can't swallow the menu click.
      await go('#/stats', 'main h1');
      await wait(600);
      await click(p.locator('.user-menu__btn'));
      await p.locator('.site-tools .user-menu__switch').waitFor({ timeout: 5000 });
      await wait(500);
      await click(p.locator('.site-tools .user-menu__switch button', { hasText: 'Wren Lantern' }));
      await p.waitForSelector('.stats__table', { timeout: 8000 });
      await p.keyboard.press('Escape');
      await wait(1200);
      await scroll(330, 1800);
      await p.mouse.move(800, 400, { steps: 10 });
      await wait(1800);
    },
  },
  {
    title: 'The Gallery',
    caption: 'Fan art beside public-domain illustrations, each credited. Mature art is veiled until you choose.',
    say: 'The Gallery hangs fan art beside the rare books’ original illustrations. Every picture needs a description, and mature art stays veiled until you choose.',
    run: async () => {
      await go('#/gallery', '.art-card');
      await wait(1000);
      await scroll(520, 1800);
      await click(p.locator('.art-card', { hasText: 'Mad Tea-Party' }));
      await p.waitForSelector('.art-page h1');
      await wait(2200);
    },
  },
  {
    title: 'The Babel Cabinet',
    caption: 'A community lexicon across languages. Following a word across languages opens a hidden room.',
    say: 'The Babel Cabinet is a lexicon written by readers: one shared summary, and individual voices underneath. Following a word into another language opens a hidden room, the Translators’ Alcove.',
    run: async () => {
      await go('#/babel/lx-gege', '.lex__term');
      await wait(1600);
      await click(p.locator('.lex-link__to').first());
      await wait(1400);
      const step = p.locator('.toast', { hasText: "Translators' Alcove" }).getByRole('link', { name: 'Step inside' });
      if (await step.count()) await click(step);
      else await go('#/room/alcove');
      await wait(2600);
    },
  },
  {
    title: 'Closing',
    caption: '',
    say: 'Nyxoria. Haunting on the outside, made for reading on the inside. Built with Kiro.',
    run: async () => {
      await p.evaluate(() => window.__card('<h1>Nyxoria</h1><p>stardream07.github.io/Nyxoria</p><small>BUILT WITH KIRO · KIROWEEN · COSTUME CONTEST</small>'));
      await wait(5500);
    },
  },
];

const t0 = Date.now();
const timings = [];
for (const s of scenes) {
  const start = (Date.now() - t0) / 1000;
  await cap(s.caption).catch(() => {});
  try {
    await s.run();
  } catch (e) {
    console.error(`Scene "${s.title}" had a problem: ${String(e).split('\n')[0]}`);
  }
  // Hold the last frame until the line can be read at an easy pace (2.4 words a second, plus a breath).
  const need = s.say.split(/\s+/).length / 2.4 + 0.8;
  const spent = (Date.now() - t0) / 1000 - start;
  if (spent < need) await wait(Math.round((need - spent) * 1000));
  timings.push({ ...s, start, end: (Date.now() - t0) / 1000 });
  console.log(`${s.title.padEnd(20)} ${start.toFixed(1)}s → ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
const total = (Date.now() - t0) / 1000;
const video = p.video();
await ctx.close();
await mkdir(dirname(out), { recursive: true });
await copyFile(await video.path(), out);
await b.close();
await rm(tmp, { recursive: true, force: true });

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const script = `# Nyxoria demo: narration script

Recorded ${new Date().toISOString().slice(0, 10)} by \`demo/record.mjs\`. Length: **${mmss(total)}** (YouTube limit for judging: 3:00).
The timings below come from the recording itself, so each line fits its scene. Read at an easy pace (about 140 words a minute).

| Time | On screen | Say |
| --- | --- | --- |
${timings.map((s) => `| ${mmss(s.start)}–${mmss(s.end)} | **${s.title}**${s.caption ? `<br>Caption: “${s.caption}”` : ''} | ${s.say} |`).join('\n')}

## Recording the voice
1. Open the video (\`nyxoria-demo/nyxoria-demo.webm\` on your Desktop, or wherever \`DEMO_OUT\` pointed) in any editor that can add an audio track: Clipchamp (built into Windows), CapCut,
   DaVinci Resolve, or iMovie. Trim the first second: it is the browser's blank tab opening.
2. Record yourself reading each line as its scene plays. A phone in a quiet room is fine; hold it a hand's width away.
3. Don't add copyrighted music. If you want music, use YouTube Studio's free Audio Library after uploading.
4. Export as MP4 (1280×720 or 1920×1080), upload to YouTube as **Public**, and paste the link into Devpost.

## Re-recording
Start the dev server (\`npm run dev -- --port 4173\`), then run \`node demo/record.mjs\`. Use a fresh browser profile each time; the
script starts from a clean one automatically.
`;
await writeFile(join(here, 'SCRIPT.md'), script);
// Scene timings for demo/narrate.py, which voices each line at the start of its scene.
const round = (n) => Math.round(n * 10) / 10;
await writeFile(join(here, 'timings.json'), JSON.stringify({
  total: round(total),
  videoOffset: round((t0 - tVideo) / 1000),
  scenes: timings.map((s) => ({ title: s.title, start: round(s.start), say: s.say })),
}, null, 2) + '\n');
console.log(`\nVideo: ${out}\nLength: ${mmss(total)}\nScript: ${join(here, 'SCRIPT.md')}`);
