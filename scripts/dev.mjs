// Local game with a throwaway reef in .dev-data (never touches Netlify). `npm run dev`
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi } from '../game/api.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.PORT ?? 8787);
const file = join(root, '.dev-data', `${process.env.REEF ?? 'reef'}.json`);
await mkdir(join(root, '.dev-data'), { recursive: true });
let text = existsSync(file) ? readFileSync(file, 'utf8') : null, version = 1;
const backend = {
  async read() { return text && { state: JSON.parse(text), tag: String(version) }; },
  async write(state, tag) {
    if (tag ? tag !== String(version) : text) return false;
    text = JSON.stringify(state); version++;
    await writeFile(`${file}.tmp`, text).then(() => rename(`${file}.tmp`, file)).catch(() => {});
    return true;
  },
};
const handle = createApi({ backend, env: { key: 'dev', secret: 'dev', adminKey: 'dev', live: false, scope: 'dev' } });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain' };
const csp = readFileSync(join(root, 'netlify.toml'), 'utf8').match(/Content-Security-Policy = "([^"]+)"/)[1];

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  if (url.pathname.startsWith('/api/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await handle(new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }));
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(await r.text()); return;
  }
  const path = normalize(join(root, 'public', url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
  if (!path.startsWith(join(root, 'public'))) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': `${types[extname(path)] ?? 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-store', 'content-security-policy': csp }); res.end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`The Reef (local): http://localhost:${port}/#k=dev`));
