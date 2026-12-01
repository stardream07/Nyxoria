// Compares two screenshot sets pixel by pixel in the browser: node tests/e2e/diff-shots.mjs before after
import { chromium } from 'playwright';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const [a, bSet] = process.argv.slice(2);
const dir = (l) => fileURLToPath(new URL(`./.shots/${l}/`, import.meta.url));
const files = (await readdir(dir(a))).filter((f) => f.endsWith('.png'));
const br = await chromium.launch();
const p = await br.newPage();
for (const f of files) {
  let other;
  try { other = await readFile(dir(bSet) + f); } catch { console.log(`${f}: missing in ${bSet}`); continue; }
  const one = (await readFile(dir(a) + f)).toString('base64');
  const two = other.toString('base64');
  const r = await p.evaluate(async ([x, y]) => {
    const load = (s) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + s; });
    const [i1, i2] = await Promise.all([load(x), load(y)]);
    const w = Math.min(i1.width, i2.width), h = Math.min(i1.height, i2.height);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.drawImage(i1, 0, 0); const d1 = g.getImageData(0, 0, w, h).data;
    g.clearRect(0, 0, w, h); g.drawImage(i2, 0, 0); const d2 = g.getImageData(0, 0, w, h).data;
    let diff = 0;
    for (let k = 0; k < d1.length; k += 4) if (Math.abs(d1[k] - d2[k]) + Math.abs(d1[k + 1] - d2[k + 1]) + Math.abs(d1[k + 2] - d2[k + 2]) > 30) diff++;
    return { pct: (100 * diff) / (w * h) };
  }, [one, two]);
  console.log(`${f.padEnd(16)} ${r.pct.toFixed(2)}% of pixels differ`);
}
await br.close();
