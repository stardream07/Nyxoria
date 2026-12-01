// Production server: serves the built app from ./dist and the AI proxy under /api/ai.
// Usage: npm run build && npm start   (reads .env if present)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { createAiHandler } from './ai.mjs';

const root = resolve('dist');
const port = Number(process.env.PORT) || 4173;
const host = process.env.HOST || '127.0.0.1';
const ai = createAiHandler(process.env);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};

createServer(async (req, res) => {
  const path = decodeURIComponent((req.url || '/').split('?')[0]);
  if (path.startsWith('/api/')) return ai(req, res, () => { res.statusCode = 404; res.end('Not found'); });
  const file = normalize(join(root, path === '/' ? 'index.html' : path));
  if (!file.startsWith(root)) {
    res.statusCode = 403;
    return res.end('Forbidden');
  }
  try {
    const s = await stat(file);
    const target = s.isDirectory() ? join(file, 'index.html') : file;
    res.setHeader('Content-Type', TYPES[extname(target)] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(await readFile(target));
  } catch {
    res.setHeader('Content-Type', TYPES['.html']);
    res.end(await readFile(join(root, 'index.html')));
  }
}).listen(port, host, () => console.log(`Kindly Archive on http://${host}:${port}`));
