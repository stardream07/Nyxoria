// Runs every browser suite against a fresh Vite dev server.
// Usage: npm run test:e2e            (all suites)
//        npm run test:e2e -- library  (only suites whose file name contains "library")
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const only = process.argv.slice(2);

// Suites run in this order; any other t-*.mjs file runs afterwards, alphabetically.
const ORDER = ['t-regress.mjs', 't-social.mjs', 't-library.mjs', 't-ui.mjs'];
const all = (await readdir(here)).filter((f) => /^t-.*\.mjs$/.test(f));
const suites = [...ORDER.filter((f) => all.includes(f)), ...all.filter((f) => !ORDER.includes(f)).sort()].filter(
  (f) => !only.length || only.some((o) => f.includes(o)),
);

const freePort = () =>
  new Promise((res, rej) => {
    const s = createServer();
    s.unref();
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => res(port));
    });
  });

const port = Number(process.env.E2E_PORT) || (await freePort());
const base = `http://localhost:${port}/`;
const isWin = process.platform === 'win32';
// Tests run without an AI key unless a suite starts the mock server itself.
const viteEnv = { ...process.env, AI_API_KEY: '', AI_TEXT_MODEL: '', AI_BASE_URL: '' };
// Run Vite's own entry with this Node binary (no shell wrapper), so the pid we hold is the server itself.
const vite = spawn(process.execPath, [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(port), '--strictPort'], { cwd: root, env: viteEnv, stdio: ['ignore', 'pipe', 'pipe'] });
let viteLog = '';
vite.stdout.on('data', (d) => (viteLog += d));
vite.stderr.on('data', (d) => (viteLog += d));

// Synchronous, so it also works from the 'exit' handler.
const stop = () => {
  if (vite.exitCode !== null || vite.killed) return;
  if (isWin) spawnSync('taskkill', ['/pid', String(vite.pid), '/T', '/F'], { stdio: 'ignore' });
  else vite.kill('SIGTERM');
};
process.on('exit', stop);
process.on('SIGINT', () => { stop(); process.exit(130); });

async function waitForServer() {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(base);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Vite did not start on ${base}\n${viteLog}`);
}

function runSuite(file) {
  return new Promise((res) => {
    const child = spawn(process.execPath, [join(here, file)], { cwd: here, env: { ...process.env, E2E_BASE: base }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => res({ out, code }));
  });
}

let pass = 0;
let fail = 0;
try {
  await waitForServer();
  console.log(`Vite ready on ${base}`);
  for (const f of suites) {
    const t0 = Date.now();
    const { out, code } = await runSuite(f);
    const lines = out.split(/\r?\n/);
    const p = lines.filter((l) => l.startsWith('PASS')).length;
    const bad = lines.filter((l) => /^(FAIL|THREW)/.test(l) || (code !== 0 && /Error/.test(l)));
    pass += p;
    fail += bad.length + (code !== 0 && !bad.length ? 1 : 0);
    console.log(`${bad.length || code ? 'FAIL' : 'ok  '} ${f.padEnd(22)} ${String(p).padStart(4)} passed${bad.length ? `, ${bad.length} failed` : ''}${code ? ` (exit ${code})` : ''}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    for (const l of bad) console.log(`    ${l}`);
  }
} catch (e) {
  console.error(String(e));
  fail++;
} finally {
  stop();
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
