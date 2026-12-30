// Local game with a throwaway reef in .dev-data (never touches Netlify). `npm run dev` or `npm run dev -- demo`
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi } from '../game/api.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.PORT ?? 8787);
const reefName = process.argv[2] ?? process.env.REEF ?? 'reef';
const file = join(root, '.dev-data', `${reefName}.json`);
const kept = join(root, '.dev-data', `${reefName}-kept`);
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
  async keep(key, value) { const f = join(kept, `${key}.json`); await mkdir(dirname(f), { recursive: true }); if (!existsSync(f)) await writeFile(f, JSON.stringify(value)); },
  async get(key) { const f = join(kept, `${key}.json`); return f.startsWith(kept) && existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; },
  async list(prefix) { const d = join(kept, prefix); return existsSync(d) ? readdirSync(d).map((n) => prefix + n.replace(/\.json$/, '')).sort() : []; },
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
