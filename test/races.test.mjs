import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { act } from '../game/rules.mjs';
import { BALANCE as B } from '../game/balance.mjs';
import { DAY } from '../game/util.mjs';
import { randomGenes } from '../public/js/shared/parts.js';

test('twelve friends acting at the same instant all keep their changes', async () => {
  const w = world({ lag: true });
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
  const w = world({ lag: true });
  const p = await w.join('Greedy');
  const rs = await Promise.all(Array.from({ length: 20 }, () => p.act('plant', { kind: 'grass', x: 0.5 })));
  assert.equal(rs.filter((r) => r.status === 200).length, B.actionsPerDay);
  assert.equal(w.backend.peek().plants.length, B.actionsPerDay);
});

test('a retried request is not charged twice', async () => {
  const w = world({ lag: true });
  const p = await w.join('Flaky');
  const same = { actId: 'same-id-123', kind: 'grass', x: 0.5 };
  const rs = await Promise.all([p.act('plant', same), p.act('plant', same), p.act('plant', same)]);
  assert.ok(rs.every((r) => r.status === 200));
  assert.equal(w.backend.peek().plants.length, 1);
  assert.equal(rs[2].reef.me.actionsLeft, B.actionsPerDay - 1);
});

test('two people opening the reef after days away see one identical history, saved once', async () => {
  const w = world({ lag: true });
  const [a, b] = [await w.join('Ann'), await w.join('Bo')];
  for (const p of [a, b]) { await p.release('One', { genes: randomGenes(Math.random, 'hunter') }); await p.release('Two'); }
  w.clock.now += 6 * DAY;
  const before = w.backend.writes;
  const [ra, rb] = await Promise.all([a.reef(), b.reef()]);
  assert.deepEqual(ra.reef.log, rb.reef.log);
  assert.deepEqual(ra.reef.creatures.map((c) => [c.id, c.hunger, c.health]), rb.reef.creatures.map((c) => [c.id, c.hunger, c.health]));
  assert.equal(w.backend.writes - before, 1);
});

test('same name claimed twice at once makes one player', async () => {
  const w = world({ lag: true });
  const rs = await Promise.allSettled([w.join('Sam', '1111'), w.join('SAM', '2222')]);
  assert.equal(rs.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(Object.keys(w.backend.peek().players).length, 1);
});

test('event help from several people at the same instant all counts, and finishes it exactly once', async () => {
  const w = world({ lag: true }); const ps = await Promise.all(['Ann', 'Bo', 'Cy', 'Di'].map((n) => w.join(n)));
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

test('digging everything up at once still only counts each shell once', async () => {
  const w = world({ lag: true }); const a = await w.join('Ann'); const ids = (await a.reef()).reef.me.shells.map((x) => x.id);
  await Promise.all([...ids, ...ids, ...ids].map((id) => a.free('dig', { id })));
  assert.equal(Object.values(w.backend.peek().players.p1.shells).reduce((x, y) => x + y, 0), B.shellsPerDay);
});
