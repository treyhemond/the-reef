// Fills a local throwaway reef with grown residents, for trying things out.
//   node scripts/seed.mjs myreef [storm|bloom|egg|baby|nest|life|bottle|rightwhale|sawfish|...]     then: REEF=myreef npm run dev
// Players Trey, Sam and Jo all have PIN 1234.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createApi } from '../game/api.mjs';
import { startEvent } from '../game/events.mjs';
import { nests } from '../game/breeding.mjs';
import { befriend } from '../game/bonds.mjs';
import { bury, goMissing } from '../game/sim.mjs';
import { records } from '../game/records.mjs';
import { say } from '../game/log.mjs';
import { arrive } from '../game/guide.mjs';
import { VISITORS } from '../public/js/shared/finds.js';
import { randomGenes, SPECIES, PLANTS, DECOR } from '../public/js/shared/parts.js';

const [name = 'reef', ...extras] = process.argv.slice(2);
let state = null, v = 0;
const backend = { async read() { return state && { state: structuredClone(state), tag: String(v) }; }, async write(s) { state = structuredClone(s); v++; return true; }, async keep() {} };
const handle = createApi({ backend, env: { key: 'dev', secret: 'dev', live: false, scope: 'dev' } });
const call = async (path, body, token = '') => (await handle(new Request(`http://x/api/${path}`, { method: 'POST', headers: { 'x-reef-key': 'dev', 'x-reef-token': token }, body: JSON.stringify(body) }))).json();
const names = ['Gerald', 'Brenda', 'Moist Carl', 'Regional Manager', 'Soup', 'Dr. Gills', 'Tax Season', 'Janet', 'Lump'];
let n = 0; const first = Math.floor(Math.random() * SPECIES.length); // a spread of species, different every time
for (const who of ['Trey', 'Sam', 'Jo']) {
  const { token } = await call('enter', { name: who, pin: '1234', mode: 'new' });
  for (let i = 0; i < 3; i++) { for (const p of Object.values(state.players)) p.day = null; await call('act', { actId: `seed-${n}-xxxx`, type: 'release', name: names[n++], plaque: 'Feeds mainly on attention.', genes: { ...randomGenes(), species: SPECIES[(first + n * 7) % SPECIES.length].id } }, token); }
}
const now = Date.now();
state.creatures.forEach((c, i) => Object.assign(c, { size: i === 8 ? 0.6 : 1 + (i % 3) * 0.05, hunger: 15 + i * 5, bornAt: now - 7 * 864e5 }));
state.simAt = now;
Object.values(state.players).forEach((p, i) => { p.day = null; state.plants.push({ id: 'sg' + i, kind: PLANTS[i * 2].id, owner: p.id, x: 0.36 + i * 0.13, z: 0.3 + i * 0.25, at: now, diesAt: now + 9e8 }); state.decor.push({ id: 'sd' + i, kind: DECOR[i * 2].id, owner: p.id, x: 0.42 + i * 0.12, z: 0.7 - i * 0.2, at: now }); });
for (const x of extras) {
  if (['storm', 'bloom', 'egg'].includes(x)) startEvent(state, x, now);
  if (VISITORS.some((v) => v.id === x)) arrive(state, x, now);
  if (x === 'bottle') state.bottles.push({ id: 'b0', by: Object.keys(state.players)[1], at: now - 36e5, text: 'Whoever keeps putting hats on Gerald: he has started to like it. Please stop.', x: 0.42 });
  if (x === 'nest') state.nests.push({ id: 'n0', a: state.creatures[0].id, b: state.creatures[3].id, by: 'p1', at: now, dueAt: now + 864e5 });
  if (x === 'baby') while (!state.creatures.some((c) => c.unnamed)) { state.rng += 99; state.nests = [{ id: 'n0', a: state.creatures[0].id, b: state.creatures[3].id, by: 'p1', at: now, dueAt: now }]; nests(state, now); }
}
if (extras.includes('life')) { // friends, a murder, a record or two, a grave, one missing
  const [a, b, c, d, e, f] = state.creatures;
  befriend(state, a, b, now); befriend(state, d, e, now); c.kills = 3; c.size = 1.2; b.babies = 2; records(state, now);
  say(state, now, 'eaten', { c, d: e }); c.meals.push('Sam’s bluegill Soup'); bury(state, e, now, 'eaten', { by: c }); goMissing(state, f, now);
}
mkdirSync(new URL('../.dev-data/', import.meta.url), { recursive: true });
writeFileSync(new URL(`../.dev-data/${name}.json`, import.meta.url), JSON.stringify(state));
console.log(`Seeded ${name}: ${state.creatures.length} residents`);
