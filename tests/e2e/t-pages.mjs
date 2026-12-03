// The production build works from a sub-path, as GitHub Pages serves it (https://<user>.github.io/Nyxoria/):
// assets load, deep links open the right page, and the missing AI server is reported as static hosting.
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const R = [];
const ok = (n, c, x = '') => R.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`);
const root = fileURLToPath(new URL('../../', import.meta.url));
const out = join(tmpdir(), `nyxoria-pages-${process.pid}`);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.jpg': 'image/jpeg' };
const errors = [];
let server;
let b;

try {
  const built = spawnSync(process.execPath, [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], { cwd: root, encoding: 'utf8' });
  ok('production build succeeds', built.status === 0, (built.stderr || '').slice(0, 300));

  // A static server like GitHub Pages: only /Nyxoria/* exists, and there is no /api.
  server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (!url.pathname.startsWith('/Nyxoria/')) return res.writeHead(404).end('not found');
    let file = normalize(join(out, decodeURIComponent(url.pathname.slice('/Nyxoria/'.length))));
    if (!file.startsWith(out)) return res.writeHead(403).end();
    try {
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file));
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/Nyxoria/`;

  b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => (localStorage.setItem('kindly.entrance.v1', '1'), localStorage.getItem('kindly.session.v1') || localStorage.setItem('kindly.session.v1', '{"userId":"me"}')));
  const p = await ctx.newPage();
  const missing = [];
  p.on('pageerror', (e) => errors.push('PAGE ' + String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|favicon|404|api\/ai/.test(m.text())) errors.push(m.text()); });
  p.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(base) && !r.url().includes('/api/ai/')) missing.push(r.url().slice(base.length)); });

  await p.goto(base);
  await p.waitForSelector('main h1');
  ok('Threshold renders from the sub-path', (await p.locator('main h1').first().textContent()) === 'Nyxoria');
  await p.goto(base + '#/babel/lx-gege');
  await p.waitForSelector('h1.lex__term');
  ok('deep link opens a lazy-loaded page', (await p.locator('h1.lex__term').textContent()) === '哥哥');
  await p.goto(base + '#/gallery');
  await p.waitForSelector('.art-card img');
  await p.locator('.art-card img').first().evaluate((img) => (img.complete ? null : new Promise((r) => (img.onload = r))));
  ok('images load', (await p.locator('.art-card img').first().evaluate((i) => i.naturalWidth)) > 0);
  await p.goto(base + '#/story/a-christmas-carol/1');
  await p.waitForSelector('.cv-text p');
  ok('public-domain library chunk loads', (await p.locator('.cv-text p').count()) > 10);
  await p.goto(base + '#/atelier/dreams');
  await p.waitForSelector('.atelier');
  await p.waitForTimeout(800);
  ok('AI reported missing on static hosting', /static hosting|No AI service/.test(await p.locator('main').innerText()));
  ok('no missing files', missing.length === 0, missing.slice(0, 5).join(', '));
  await ctx.close();
} catch (e) {
  R.push('THREW ' + String(e).split('\n').slice(0, 4).join(' | '));
} finally {
  await b?.close();
  server?.close();
  await rm(out, { recursive: true, force: true });
}
ok('no console/page errors', errors.length === 0, errors.slice(0, 4).join(' || '));
console.log(R.join('\n'));
