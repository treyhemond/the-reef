import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, freshReef, bury, SYSTEMS } from '../game/sim.mjs';
import { befriend } from '../game/bonds.mjs';
import { records } from '../game/records.mjs';
import { addPlayer, act, viewFor, FREE } from '../game/rules.mjs';
import { startEvent } from '../game/events.mjs';
import { mixGenes, nests } from '../game/breeding.mjs';
import { BALANCE as B } from '../game/balance.mjs';
import { HOUR, DAY } from '../game/util.mjs';
import { randomGenes, validGenes } from '../public/js/shared/parts.js';
import { shellsFor } from '../game/guide.mjs';
import { VISITORS, SHELLS } from '../public/js/shared/finds.js';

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

test('babies take after a parent, or are at least a real animal', () => {
  const { s, cs: [a, b] } = cast(['A', 'B']); a.genes = { species: 'manatee', tone: 0, length: 90, heft: 90 }; b.genes = { species: 'octopus', tone: 2, length: 10, heft: 10 };
  const seen = { manatee: 0, octopus: 0, other: 0 };
  for (let i = 0; i < 400; i++) { const { genes, odd } = mixGenes(s, a.genes, b.genes); assert.ok(validGenes(genes)); const own = genes.species in seen; assert.equal(own, !odd); seen[own ? genes.species : 'other']++; }
  assert.ok(seen.manatee > 100 && seen.octopus > 100 && seen.other > 15 && seen.other < 100, JSON.stringify(seen));
});

test('giants turn up in season, for people who are around to see them', () => {
  const seen = new Map();
  for (let seed = 1; seed <= 6; seed++) {
    const t = Date.UTC(2026, 0, 1), s = freshReef(t, seed), p = addPlayer(s, t, { name: 'A', pin: null }); let last = null;
    for (let h = 0; h < 365 * 24; h += 6) { p.activeAt = t + h * HOUR; advance(s, t + h * HOUR); if (s.visitor && s.visitor.id !== last) { last = s.visitor.id; const m = new Date(s.visitor.at - 5 * HOUR).getUTCMonth() + 1; seen.set(s.visitor.kind, [...(seen.get(s.visitor.kind) ?? []), m]); } }
  }
  for (const v of VISITORS) { const months = seen.get(v.id) ?? []; assert.ok(months.length, `${v.id} never came`); assert.ok(months.every((m) => v.months.includes(m)), `${v.id}: ${months}`); }
  const total = [...seen.values()].flat().length / 6; assert.ok(total > 35 && total < 75, `${total} a year`);
  const t = Date.UTC(2026, 0, 1), s = freshReef(t, 3); addPlayer(s, t, { name: 'A', pin: null }); advance(s, t + 200 * DAY); assert.equal(s.visitor, null); assert.deepEqual(s.sightings, {});
});
test('every shell can be found, and the rare ones are rare', () => {
  const { t, s, p } = cast([]); const n = {};
  for (let d = 0; d < 1500; d++) { const now = t + d * DAY; for (const x of shellsFor(s, p, now)) { const { shell } = FREE.dig(s, p, now, { id: x.id }); n[shell] = (n[shell] ?? 0) + 1; } }
  assert.deepEqual(Object.keys(n).sort(), SHELLS.map((x) => x.id).sort()); assert.ok(n.coin < n.coquina / 5 && n.junonia < n.coquina / 5, JSON.stringify(n));
});
test('twins happen when there is room for two, and never when there isn’t', () => {
  for (const [mine, possible] of [[2, true], [4, false]]) {
    let twins = 0;
    for (let i = 0; i < 300; i++) {
      const { t, s, p, cs: [a, b] } = cast(['A', 'B', 'C', 'D'].slice(0, mine)); s.rng += i * 977;
      s.nests.push({ id: 'n', a: a.id, b: b.id, by: p.id, at: t, dueAt: t }); nests(s, t);
      if (s.log.at(-1).kind === 'bornTwins') { twins++; assert.equal(s.creatures.length, mine + 2); assert.doesNotMatch(s.log.at(-1).text, /\{\w+\}|undefined/); }
    }
    assert.equal(twins > 5, possible, `${twins} with ${mine} already`);
  }
});
