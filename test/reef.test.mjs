import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { advance, freshReef, bury, SYSTEMS } from '../game/sim.mjs';
import { befriend } from '../game/bonds.mjs';
import { records } from '../game/records.mjs';
import { addPlayer, act, christen, viewFor } from '../game/rules.mjs';
import { startEvent } from '../game/events.mjs';
import { mixGenes, notInTheMood } from '../game/breeding.mjs';
import { LINES } from '../game/lines.mjs';
import { BALANCE as B } from '../game/balance.mjs';
import { HOUR, DAY, nextMidnight, dayKey } from '../game/util.mjs';
import { cleanText, randomGenes, validGenes } from '../public/js/shared/parts.js';

test('twelve friends acting at the same instant all keep their changes', async () => {
  const w = world();
  const ps = await Promise.all(Array.from({ length: 12 }, (_, i) => w.join(`Friend ${i}`)));
  const rs = await Promise.all(ps.map((p, i) => p.release(`Fish ${i}`)));
  assert.deepEqual(rs.map((r) => r.status), Array(12).fill(200));
  const s = w.backend.peek();
  assert.equal(s.creatures.length, 12);
  assert.equal(new Set(s.creatures.map((c) => c.id)).size, 12);
  assert.equal(s.log.filter((e) => e.kind === 'release').length, 12);
  assert.ok(w.backend.refused > 0, 'the race really happened');
});

test('one player firing twenty actions at once still only gets the daily four', async () => {
  const w = world();
  const p = await w.join('Greedy');
  const rs = await Promise.all(Array.from({ length: 20 }, () => p.act('plant', { kind: 'grass', x: 0.5 })));
  assert.equal(rs.filter((r) => r.status === 200).length, B.actionsPerDay);
  assert.equal(w.backend.peek().plants.length, B.actionsPerDay);
});

test('a retried request is not charged twice', async () => {
  const w = world();
  const p = await w.join('Flaky');
  const same = { actId: 'same-id-123', kind: 'grass', x: 0.5 };
  const rs = await Promise.all([p.act('plant', same), p.act('plant', same), p.act('plant', same)]);
  assert.ok(rs.every((r) => r.status === 200));
  assert.equal(w.backend.peek().plants.length, 1);
  assert.equal(rs[2].reef.me.actionsLeft, B.actionsPerDay - 1);
});

test('two people opening the reef after days away see one identical history, saved once', async () => {
  const w = world();
  const [a, b] = [await w.join('Ann'), await w.join('Bo')];
  for (const p of [a, b]) { await p.release('One', { genes: randomGenes(Math.random, 'hunter') }); await p.release('Two'); }
  w.clock.now += 6 * DAY;
  const before = w.backend.writes;
  const [ra, rb] = await Promise.all([a.reef(), b.reef()]);
  assert.deepEqual(ra.reef.log, rb.reef.log);
  assert.deepEqual(ra.reef.creatures.map((c) => [c.id, c.hunger, c.health]), rb.reef.creatures.map((c) => [c.id, c.hunger, c.health]));
  assert.equal(w.backend.writes - before, 1);
});

test('one long gap and many short ones produce the same reef', () => {
  const build = () => {
    const t = Date.UTC(2026, 1, 1); const s = freshReef(t, 99); const p = addPlayer(s, t, { name: 'A', pin: null });
    let i = 0; let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const n of ['x', 'y', 'z', 'q', 'r']) { p.day = null; act(s, p, t, { actId: `aaaa-${i++}-bbb`, type: 'release', name: n, genes: randomGenes(rnd) }); }
    return [s, t];
  };
  const [one, t] = build(); const [many] = build();
  advance(one, t + 20 * DAY);
  for (let h = 0; h <= 480; h += 7) advance(many, t + h * HOUR);
  advance(many, t + 20 * DAY);
  assert.deepEqual(one, many);
});

test('daily actions reset at midnight Eastern, including across clock changes', async () => {
  const w = world({ start: Date.UTC(2026, 5, 11, 3, 50) }); // 11:50pm Eastern
  const p = await w.join('Night owl');
  for (let i = 0; i < 4; i++) await p.act('plant', { kind: 'coontail', x: 0.1 });
  assert.equal((await p.act('feed')).code, 'no-actions');
  w.clock.now += 11 * 60000;
  assert.equal((await p.act('feed')).status, 200);
  for (const [day, hours] of [[Date.UTC(2026, 2, 8, 5), 23], [Date.UTC(2026, 10, 1, 4), 25], [Date.UTC(2026, 6, 4, 4), 24]]) {
    assert.equal(nextMidnight(day) - day, hours * HOUR);
    assert.notEqual(dayKey(nextMidnight(day)), dayKey(nextMidnight(day) - 1));
  }
});

test('a week unattended hurts but never empties the reef', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const t = Date.UTC(2026, 3, 1); const s = freshReef(t, seed);
    let i = 0; const rnd = () => { seed; return ((i++ * 48271 + seed * 7) % 65537) / 65537; };
    for (let k = 0; k < 3; k++) { const p = addPlayer(s, t, { name: `P${k}`, pin: null }); for (let j = 0; j < 4; j++) { p.day = null; act(s, p, t, { actId: `aaaa-${k}-${j}-b`, type: 'release', name: 'F', genes: randomGenes(rnd) }); } }
    advance(s, t + 7 * DAY);
    assert.ok(s.creatures.length >= 4, `seed ${seed}: ${s.creatures.length}`);
    advance(s, t + 90 * DAY);
    assert.ok(s.creatures.filter((c) => c.status === 'alive').length >= B.survivorsFloor);
  }
});

test('while you were gone: others’ news, not your own, once per visit', async () => {
  const w = world();
  const [a, b] = [await w.join('Ann'), await w.join('Bo')];
  await a.visit(); await a.release('Annfish');
  w.clock.now += 30 * 60000;
  await b.visit(); await b.release('Bofish');
  w.clock.now += 5 * HOUR;
  const back = await a.visit();
  assert.ok(back.gone.some((e) => e.text.includes('Bofish')));
  assert.ok(!back.gone.some((e) => e.kind === 'release' && e.text.includes('Annfish')));
  assert.ok(back.awayMs >= 5 * HOUR);
  w.clock.now += 6 * HOUR;
  assert.ok(!(await a.visit()).gone.some((e) => e.kind === 'release'));
});

test('PINs: same identity elsewhere, wrong ones refused, then locked, devices stay signed in', async () => {
  const w = world();
  const a = await w.join('Trey', '4821');
  await a.release('Mine');
  const again = await w.join('  trey ', '4821', 'back');
  assert.equal((await again.reef()).reef.me.id, (await a.reef()).reef.me.id);
  const guesses = [];
  for (let i = 0; i < 6; i++) guesses.push(await w.join('Trey', '0000', 'back').catch((e) => e.code));
  assert.deepEqual(guesses, [...Array(5).fill('wrong-pin'), 'locked']);
  assert.equal(await w.join('Trey', '4821', 'back').catch((e) => e.code), 'locked');
  assert.equal((await a.reef()).status, 200);
  w.clock.now += 16 * 60000;
  assert.ok((await w.join('Trey', '4821', 'back')).token);
  assert.equal(await w.join('Nobody', '4821', 'back').catch((e) => e.code), 'unknown');
});

test('same name claimed twice at once makes one player', async () => {
  const w = world();
  const rs = await Promise.allSettled([w.join('Sam', '1111'), w.join('SAM', '2222')]);
  assert.equal(rs.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(Object.keys(w.backend.peek().players).length, 1);
});

test('the server refuses forged, malformed and out-of-bounds requests', async () => {
  const w = world(); const p = await w.join('Ann');
  assert.equal((await w.call('GET', 'reef', undefined, { 'x-reef-key': 'nope' })).code, 'no-key');
  assert.equal((await w.call('GET', 'reef', undefined, { 'x-reef-token': 'p1.forged' })).code, 'signed-out');
  assert.equal((await w.call('GET', 'reef', undefined, { 'x-reef-token': '__proto__.x' })).code, 'signed-out');
  assert.equal((await p.release('X', { genes: { species: 'unicorn', tone: 0, length: 50, heft: 50 } })).code, 'bad-genes');
  assert.equal((await p.release(' \u200b ')).code, 'no-name');
  assert.equal((await p.act('constructor')).code, 'bad-request');
  assert.equal((await p.act('plant', { kind: 'money' })).code, 'bad-kind');
  assert.equal((await p.act('plant', { kind: 'grass', x: 1e9 })).reef.plants[0].x, 0.98);
  assert.equal((await p.act('release', { junk: 'x'.repeat(5000) })).code, 'too-big');
  assert.equal((await p.reef()).reef.me.actionsLeft, 3, 'refusals are free');
});

test('typed text is capped and stripped of trickery but otherwise left alone', async () => {
  assert.equal([...cleanText('x'.repeat(500), 20)].length, 20);
  assert.equal(cleanText('a\u202Eevil\u0000\n b', 40), 'a evil b');
  assert.equal(cleanText('<b>Zoë 🐟</b>', 40), '<b>Zoë 🐟</b>');
  const w = world(); const p = await w.join('Ann');
  const r = await p.release('{d}$&<img>', { plaque: 'y'.repeat(900) });
  assert.equal(r.reef.creatures[0].plaque.length, 140);
  assert.ok(r.reef.log.at(-1).text.includes('{d}$&<img>'));
});

test('mischief: once a day, not on newcomers, not twice on the same victim, never directly fatal', async () => {
  const w = world();
  const [a, b, c] = [await w.join('Ann'), await w.join('Bo'), await w.join('Cy')];
  const target = (await a.release('Victim')).outcome.creature;
  assert.equal((await b.act('mischief', { kind: 'lunch', target })).code, 'too-new');
  w.clock.now += 25 * HOUR;
  w.backend.edit((s) => { s.creatures[0].status = 'alive'; });
  assert.equal((await b.act('mischief', { kind: 'lunch', target })).status, 200);
  assert.equal((await b.act('mischief', { kind: 'hat', target })).code, 'mischief-limit');
  assert.equal((await c.act('mischief', { kind: 'glass', target })).code, 'cooldown');
  assert.ok(w.backend.peek().creatures[0].health > 90);
});

test('nothing private reaches the browser', async () => {
  const w = world(); const p = await w.join('Ann'); await p.release('F');
  w.backend.edit((s) => { Object.assign(s.creatures[0], { status: 'missing', backAt: 1, returns: false }); });
  const text = JSON.stringify(viewFor(w.backend.peek(), Object.values(w.backend.peek().players)[0], w.clock.now));
  for (const word of ['pin', 'salt', 'hash', 'backAt', 'returns', 'rng', 'epoch', 'lifespan']) assert.ok(!text.includes(`"${word}"`), word);
});

test('time skipping works on previews and does not exist on the live site', async () => {
  const w = world(); const p = await w.join('Ann');
  assert.equal((await p.lab({ skipHours: 48 })).skipped, 48);
  assert.ok((await p.reef()).reef.now >= w.clock.now + 48 * HOUR);
  const live = world({ live: true }); const q = await live.join('Ann');
  assert.equal((await q.lab({ skipHours: 48 })).status, 404);
  assert.equal((await q.lab({ wipe: true })).status, 404);
  assert.equal((await q.reef()).reef.preview, false);
});

test('admin can reset a PIN, and yesterday’s reef is backed up', async () => {
  const w = world(); const a = await w.join('Ann');
  assert.equal((await w.call('POST', 'admin', { do: 'players' })).status, 404);
  await w.call('POST', 'admin', { do: 'reset-pin', name: 'ann' }, { 'x-reef-admin': 'a' });
  assert.equal((await a.reef()).code, 'signed-out');
  const b = await w.join('Ann', '9999', 'back');
  w.clock.now += DAY; await b.reef();
  assert.equal(Object.keys(w.backend.backups).length, 1);
});

test('every kind of log line turns up and fills in completely over a long, busy life', () => {
  let q = 11; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647;
  const t0 = Date.UTC(2026, 0, 1); const s = freshReef(t0, 7);
  const ps = ['Sam', 'Trey', 'Chris'].map((name) => addPlayer(s, t0, { name, pin: null }));
  const seen = new Set(); let n = 0;
  for (let d = 0; d < 900; d++) for (const p of ps) {
    const now = t0 + d * DAY; advance(s, now);
    const living = s.creatures.filter((c) => c.status === 'alive'), some = () => living[Math.floor(rnd() * living.length)]?.id;
    const own = living.filter((c) => c.owner === p.id && !notInTheMood(s, c, now))[0]?.id;
    const tries = [
      { type: 'help', choice: ['sit', 'sing', 'shake'][Math.floor(rnd() * 3)] }, { type: 'breed', a: own, b: some() }, { type: 'release', name: 'F' + n, genes: randomGenes(rnd) },
      ...(d % 4 ? [] : [{ type: 'feed' }]), { type: 'mischief', kind: ['glass', 'lunch', 'rumour', 'hat'][n % 4], target: some() }, { type: 'plant', kind: 'grass' }, { type: 'decorate', kind: 'anchor' },
    ];
    for (const a of tries.filter((x) => x.type !== 'help' || d % 60 < 40)) try { act(s, p, now, { actId: `t-${n++}-aaaaaa`, ...a }); } catch (e) { if (!e.code) throw e; }
    const baby = s.creatures.find((c) => c.unnamed && c.owner === p.id); if (baby && rnd() < 0.5) christen(s, p, now, { id: baby.id, name: 'Proper ' + n });
    for (const e of s.log) { assert.doesNotMatch(e.text, /\{\w+\}|undefined|null|NaN|\[object/); seen.add(e.kind); }
  }
  const never = Object.keys(LINES).filter((k) => !seen.has(k) && !['empty', 'feedNobody', 'nerves', 'starved', 'floor', 'sick', 'stormMissed', 'betrayed'].includes(k));
  assert.deepEqual(never, []);
});

async function grown(w, p, names) { // adults who are ready for company
  for (const n of names) { await p.release(n); }
  w.backend.edit((s) => { for (const c of s.creatures) Object.assign(c, { size: 1, hunger: 20, health: 100, stress: 0, status: 'alive' }); });
  return w.backend.peek().creatures.map((c) => c.id);
}

test('breeding: mixes the parents, belongs to whoever arranged it, can be named once', async () => {
  const w = world(); const [a, b] = [await w.join('Ann'), await w.join('Bo')];
  const [x, y] = await grown(w, a, ['Gerald', 'Brenda']); await b.release('Bofish');
  assert.equal((await b.act('breed', { a: x, b: y })).code, 'not-yours');
  assert.equal((await a.act('breed', { a: x, b: x })).code, 'bad-request');
  assert.equal((await a.act('breed', { a: x, b: y })).status, 200);
  assert.equal((await a.act('breed', { a: x, b: y })).code, 'breed-limit');
  let kid; for (let i = 0; i < 40 && !kid; i++) { // a nest can come to nothing, so run it again until it doesn't
    w.backend.edit((s) => { if (!s.nests.length) s.nests.push({ id: 'n' + i, a: x, b: y, by: 'p1', at: s.simAt, dueAt: s.simAt }); s.rng += 977; for (const id of [x, y]) Object.assign(s.creatures.find((c) => c.id === id) ?? {}, { status: 'alive', hunger: 20 }); });
    w.clock.now += 2 * HOUR; kid = (await a.reef()).reef.creatures.find((c) => c.parents);
  }
  assert.ok(kid.parents[0].includes('Gerald') && kid.parents[1].includes('Brenda'));
  assert.equal(kid.unnamed, true);
  const name = (p, body) => w.call('POST', 'name', body, { 'x-reef-token': p.token });
  assert.equal((await name(b, { id: kid.id, name: 'Mine now' })).code, 'gone');
  assert.equal((await name(a, { id: kid.id, name: 'Proper', plaque: 'Ours.' })).status, 200);
  assert.equal((await name(a, { id: kid.id, name: 'Proper' })).status, 200, 'a retry is harmless');
  assert.equal((await name(a, { id: kid.id, name: 'Again' })).code, 'named');
});

test('a player’s limit counts babies on the way', async () => {
  const w = world(); const a = await w.join('Ann'); const [x, y] = await grown(w, a, ['One', 'Two']);
  await a.act('breed', { a: x, b: y });
  w.backend.edit((s) => { const c = s.creatures[0]; for (let i = 0; i < 2; i++) s.creatures.push({ ...c, id: 'extra' + i }); s.players.p1.day.release = 0; });
  assert.equal((await a.release('Sixth')).code, 'too-many');
});

test('event help from several people at the same instant all counts, and finishes it exactly once', async () => {
  const w = world(); const ps = await Promise.all(['Ann', 'Bo', 'Cy', 'Di'].map((n) => w.join(n)));
  await ps[0].release('Fish'); await ps[0].lab({ event: 'egg' });
  const need = w.backend.peek().event.need; assert.ok(need >= 5);
  const rs = await Promise.all(ps.flatMap((p) => [p.act('help', { choice: 'shake' }), p.act('help', { choice: 'shake' }), p.act('help', { choice: 'shake' })]));
  assert.equal(rs.filter((r) => r.status === 200).length, need);
  const s = w.backend.peek();
  assert.equal(s.event, null);
  assert.equal(s.creatures.filter((c) => c.owner === 'all').length, 1);
  assert.equal(s.log.filter((e) => e.kind.startsWith('hatch')).length, 1);
  for (const p of Object.values(s.players)) assert.ok((p.day?.help ?? 0) <= B.helpsPerDay);
});

test('storms: preparation matters, and an unprepared reef still survives', () => {
  const lossWith = (done) => { let lost = 0; for (let seed = 1; seed <= 30; seed++) {
    const t = Date.UTC(2026, 4, 1); const s = freshReef(t, seed); const p = addPlayer(s, t, { name: 'A', pin: null });
    for (let i = 0; i < 4; i++) { p.day = null; act(s, p, t, { actId: `st-${i}-aaaaaaa`, type: 'release', name: 'F' + i, genes: randomGenes(Math.random, 'grazer') }); }
    for (let i = 0; i < 8; i++) s.plants.push({ id: 'g' + i, kind: 'grass', owner: p.id, x: 0.5, z: 0.5, at: t, diesAt: t + 99 * DAY });
    startEvent(s, 'storm', t); s.event.done = done ? s.event.need : 0;
    advance(s, t + 40 * HOUR); lost += 8 - s.plants.length;
    assert.ok(s.creatures.filter((c) => c.status === 'alive').length >= 3);
  } return lost / 30; };
  const [ready, not] = [lossWith(true), lossWith(false)];
  assert.ok(ready < 1 && not > 2.5, `${ready} vs ${not}`);
});

test('nothing starts in a reef nobody visits', () => {
  for (let seed = 1; seed < 30; seed++) { const t = Date.UTC(2026, 4, 1); const s = freshReef(t, seed); const p = addPlayer(s, t, { name: 'A', pin: null }); for (let i = 0; i < 4; i++) { p.day = null; act(s, p, t, { actId: `st-${i}-aaaaaaa`, type: 'release', name: 'F' + i, genes: randomGenes() }); } advance(s, t + 30 * DAY); assert.equal(s.lastEventKind, null); }
});

test('a reef saved by the first version opens with everyone still in it', async () => {
  const w = world(); const a = await w.join('Ann'); await a.release('Old friend');
  w.backend.edit((s) => { s.v = 1; s.effects = {}; for (const k of ['nests', 'event', 'lastEventAt', 'lastEventKind', 'records']) delete s[k]; delete s.players.p1.day.breed; delete s.players.p1.day.help; });
  const r = await a.reef(); assert.equal(r.status, 200); assert.equal(r.reef.creatures[0].name, 'Old friend'); assert.equal(r.reef.me.breedsLeft, 1);
  assert.equal((await a.act('plant', { kind: 'grass', x: 0.4 })).status, 200);
  w.clock.now += 10 * DAY; assert.equal((await a.reef()).status, 200);
});

const cast = (names) => {
  const t = Date.UTC(2026, 3, 1), s = freshReef(t, 5), p = addPlayer(s, t, { name: 'Ann', pin: null });
  const cs = names.map((name, i) => { act(s, p, t, { actId: `cast-${i}-aaaa`, type: 'release', name, genes: randomGenes(Math.random, 'grazer') }); p.day = null; return Object.assign(s.creatures.at(-1), { size: 1, hunger: 10, bornAt: t - 5 * DAY }); });
  return { t, s, p, cs };
};
test('friends: mutual, mourned, and whoever ate one is remembered for it', () => {
  const { t, s, p, cs: [a, b, c] } = cast(['A', 'B', 'C']);
  befriend(s, a, b, t); assert.equal(a.friend, b.id); assert.equal(b.friend, a.id);
  bury(s, b, t, 'eaten', { by: c });
  assert.equal(a.friend, undefined); assert.equal(a.grudge.id, c.id); assert.equal(a.grudge.over, 'B'); assert.ok(a.stress >= B.griefStress);
  assert.deepEqual(viewFor(s, p, t).creatures.find((x) => x.id === a.id).grudge, { id: c.id, name: 'C', over: 'B' });
  bury(s, c, t, 'oldAge'); assert.equal(a.grudge, undefined, 'no grudges against the dead');
});
test('a hunter leaves its friend alone until it is desperate', () => {
  for (const [hunger, eaten] of [[70, false], [96, true]]) {
    const { t, s, cs: [h, f, x, y, z] } = cast(['H', 'F', 'X', 'Y', 'Z']);
    h.genes = randomGenes(Math.random, 'hunter'); h.size = 1.2; h.lifespan = 99; befriend(s, h, f, t); f.size = 0.6; f.lifespan = 99; for (const o of [x, y, z]) { o.size = 1.3; o.lifespan = 99; }
    for (let i = 1; i <= 400 && s.creatures.includes(f); i++) { h.hunger = hunger; h.health = 100; f.size = 0.6; f.hunger = 10; f.health = 100; h.friend = f.id; f.friend = h.id; s.event = null; for (const o of [h, f, x, y, z]) o.status = 'alive'; s.lastHunt = 0; SYSTEMS.find((q) => q.name === 'hunting')(s, t + i * HOUR); }
    assert.equal(!s.creatures.includes(f), eaten, `at hunger ${hunger}`);
  }
});
test('records are only lost to someone better, and outlive their holder', () => {
  const { t, s, p, cs: [a, b, c, d] } = cast(['A', 'B', 'C', 'D']);
  a.kills = 3; records(s, t); assert.equal(s.records.hungriest.id, a.id);
  b.kills = 3; records(s, t); assert.equal(s.records.hungriest.id, a.id, 'a tie changes nothing');
  bury(s, a, t, 'oldAge'); records(s, t); assert.match(viewFor(s, p, t).records.find((r) => r.key === 'hungriest').text, /Ann’s [\w ]+ A/);
  c.kills = 4; records(s, t); assert.equal(s.records.hungriest.id, c.id); assert.ok(s.log.some((e) => e.kind === 'record')); assert.ok(d);
});

test('old made-up residents become real Florida animals, and nobody is lost', async () => {
  const w = world(); const a = await w.join('Ann'); await a.release('Noodle'); await a.release('Teeth'); await a.act('plant', { kind: 'grass' }); await a.act('decorate', { kind: 'cone' });
  const old = { body: 'eel', pattern: 'spots', tail: 'fork', eyes: 'googly', mouth: 'moustache', topper: 'none', sides: 'none', c1: 0, c2: 7, c3: 11, length: 11, heft: 70 };
  w.backend.edit((s) => {
    s.v = 3; s.creatures[0].genes = old; s.creatures[1].genes = { ...old, body: 'fish', mouth: 'grin', c1: 5 }; s.plants[0].kind = 'kelp'; s.decor[0].kind = 'toilet';
    s.graves.push({ id: 'z', name: 'Late', noun: 'squid', owner: 'p1', maker: 'Ann', genes: { ...old, body: 'squid' }, plaque: '', bornAt: 0, diedAt: 1, size: 1, meals: [], cause: 'Hunger' });
    s.records.oldest = { id: 'z', value: 9e9, at: 1, text: 'x', genes: { ...old, body: 'snail' } };
  });
  const { reef } = await a.reef();
  assert.deepEqual(reef.creatures.map((c) => [c.name, c.genes.species]), [['Noodle', 'moray'], ['Teeth', 'bass']]);
  assert.deepEqual([reef.graves[0].genes.species, reef.graves[0].noun, reef.records[0].genes.species, reef.plants[0].kind, reef.decor[0].kind], ['octopus', 'octopus', 'conch', 'sargassum', 'cart']);
  for (const c of reef.creatures) assert.deepEqual(validGenes(c.genes), c.genes);
  w.clock.now += 20 * DAY; assert.equal((await a.reef()).status, 200);
});
test('babies take after a parent, or are at least a real animal', () => {
  const { s, cs: [a, b] } = cast(['A', 'B']); a.genes = { species: 'manatee', tone: 0, length: 90, heft: 90 }; b.genes = { species: 'octopus', tone: 2, length: 10, heft: 10 };
  const seen = { manatee: 0, octopus: 0, other: 0 };
  for (let i = 0; i < 400; i++) { const { genes, odd } = mixGenes(s, a.genes, b.genes); assert.ok(validGenes(genes)); const own = genes.species in seen; assert.equal(own, !odd); seen[own ? genes.species : 'other']++; }
  assert.ok(seen.manatee > 100 && seen.octopus > 100 && seen.other > 15 && seen.other < 100, JSON.stringify(seen));
});
