// Races real requests against a deployed preview. Refuses to touch the live site.
//   node scripts/hammer.mjs https://<draft>--treys-reef.netlify.app
import { readFileSync } from 'node:fs';
import { randomGenes } from '../public/js/shared/parts.js';

const base = process.argv[2]?.replace(/\/$/, '');
if (!base) throw new Error('Give me a preview URL.');
let parsed;
try { parsed = new URL(base); } catch { throw new Error(`Invalid URL: ${base}`); }
const { host, hostname } = parsed;
const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
const isPreview = host.includes('--') && hostname !== 'treys-reef.netlify.app';
if (!isLocal && !isPreview) throw new Error(`Refusing to run against non-preview host: ${host}`);
const key = readFileSync(new URL('../.env', import.meta.url), 'utf8').match(/^REEF_KEY=(.+)$/m)[1].trim();
const call = async (method, path, body, token) => {
  const t = performance.now();
  const res = await fetch(`${base}/api/${path}`, { method, headers: { 'x-reef-key': key, 'x-reef-lab': 'hammer', ...(token ? { 'x-reef-token': token } : {}) }, body: body && JSON.stringify(body) });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { raw: text.slice(0, 200) }; }
  return { status: res.status, ms: Math.round(performance.now() - t), ...data };
};
const enter = (name) => call('POST', 'enter', { name, pin: '1234', mode: 'new' });
const tag = Date.now().toString(36).slice(-4);
const show = (label, rs) => console.log(label, rs.map((r) => `${r.status}${r.code ? ':' + r.code : ''} ${r.ms}ms`).join('  '), rs.find((r) => r.raw)?.raw ?? '');

const first = await enter(`h${tag}0`); show('first join', [first]);
const reef0 = await call('GET', 'reef', undefined, first.token);
if (reef0.reef?.preview !== true) throw new Error('This is not a preview. Stopping before touching anything.');
const rest = await Promise.all([1, 2, 3, 4, 5].map((i) => enter(`h${tag}${i}`))); show('5 joins at once', rest);
const ps = [first, ...rest].filter((r) => r.token);
const rel = await Promise.all(ps.map((p, i) => call('POST', 'act', { actId: `ham-${tag}-${i}-rel`, type: 'release', name: `Racer ${i}`, plaque: '', genes: randomGenes() }, p.token)));
show('6 releases at once', rel);
const burst = await Promise.all(Array.from({ length: 8 }, (_, i) => call('POST', 'act', { actId: `ham-${tag}-b-${i}`, type: 'plant', kind: 'grass', x: 0.5 }, first.token)));
show('8 actions at once by one player (3 left)', burst);
const end = (await call('GET', 'reef', undefined, first.token)).reef;
const names = end.creatures.filter((c) => end.players.some((p) => p.id === c.owner && p.name.startsWith(`h${tag}`)));
const ok = names.length === ps.length && burst.filter((b) => b.status === 200).length === 3;
console.log(`creatures kept ${names.length}/${ps.length}, extra actions allowed ${burst.filter((b) => b.status === 200).length}/3 -> ${ok ? 'PASS' : 'FAIL'}`);
await call('POST', 'lab', { wipe: true }, first.token);
process.exitCode = ok ? 0 : 1;
