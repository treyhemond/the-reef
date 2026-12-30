import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { BALANCE as B } from '../game/balance.mjs';
import { VERSION, freshReef } from '../game/sim.mjs';
import { say } from '../game/log.mjs';
import { checkSave } from '../game/snapshots.mjs';
import { DAY } from '../game/util.mjs';

const owner = (w) => (body) => w.call('POST', 'admin', body, { 'x-reef-admin': 'a' });

test('every action is on file for good: who, what, how it went, once, and no PINs', async () => {
  const w = world(); const a = await w.join('Ann', '8642');
  await a.release('Gerald'); await a.act('plant', { kind: 'grass', x: 0.5, actId: 'same-id-1' }); await a.act('plant', { kind: 'grass', x: 0.5, actId: 'same-id-1' });
  await a.free('dig', { id: (await a.reef()).reef.me.shells[0].id });
  for (let i = 0; i < 2; i++) await a.free('bottle', { text: 'Hello', actId: 'same-id-2' });
  w.backend.edit((s) => { s.creatures[0].unnamed = true; });
  const id = w.backend.peek().creatures[0].id;
  await w.call('POST', 'name', { id, name: 'Gerry' }, { 'x-reef-token': a.token });
  w.clock.now += DAY; await a.act('feed');
  const [name] = (await owner(w)({ do: 'snapshots' })).result, day = (await owner(w)({ do: 'read', name })).result;
  assert.deepEqual(day.actions.map((e) => e.type), ['release', 'plant', 'dig', 'bottle', 'name']);
  assert.ok(day.actions.every((e) => e.by === 'p1' && e.at && e.outcome.message));
  assert.equal(day.actions[0].input.name, 'Gerald'); assert.doesNotMatch(JSON.stringify(day.actions), /8642|"pin"|"hash"/);
  assert.deepEqual(w.backend.peek().actions.map((e) => e.type), ['feed'], 'a new day, a new list');
  assert.equal((await w.call('POST', 'admin', { do: 'read', name })).status, 404);
  assert.equal((await a.reef()).reef.actions, undefined);
});

test('lines, graves and actions only leave the reef once a snapshot has them', async () => {
  const w = world(); const a = await w.join('Ann'); await a.release('Gerald');
  w.backend.edit((s) => { for (let i = 0; i < B.logKeep + 50; i++) say(s, s.simAt, 'opened'); });
  await a.act('feed'); assert.ok(w.backend.peek().log.length > B.logKeep);
  for (let i = 0; i < 30; i++) { w.clock.now += 5 * DAY; await a.reef(); await a.release(`Fish ${i}`); await a.visit(); }
  const s = w.backend.peek(), seqs = new Set(), dead = new Set(), did = [];
  for (const k of [...await w.backend.list('snap/'), null]) { const c = k ? await w.backend.get(k) : s; c.log.forEach((l) => seqs.add(l.seq)); c.graves.forEach((g) => dead.add(g.id)); did.push(...c.actions); }
  assert.ok(s.log.length < 600); assert.equal(seqs.size, s.seq); assert.equal(dead.size, s.totals.dead);
  assert.equal(did.filter((e) => e.type === 'release').length, s.totals.released);
});

test('daily copies pile up instead of replacing each other', async () => {
  const w = world(); const a = await w.join('Ann');
  for (let i = 0; i < 10; i++) { w.clock.now += DAY; await a.reef(); }
  assert.equal((await owner(w)({ do: 'snapshots' })).result.length, 10);
  await a.lab({ skipHours: 48 }); assert.equal((await owner(w)({ do: 'snapshots' })).result.length, 11);
});

test('restoring brings back exactly what was there, paused, and can itself be undone', async () => {
  const w = world({ live: true }); const a = await w.join('Ann'); await a.release('Gerald');
  const saved = w.backend.peek(), name = (await owner(w)({ do: 'snapshot' })).result.replace('Saved ', '');
  w.clock.now += 90 * DAY; await a.reef();
  const b = await w.join('Bo'); await b.release('Newcomer'); const later = w.backend.peek();
  const look = await owner(w)({ do: 'restore', name });
  assert.deepEqual(look.result.wouldBecome.creatures, ['Gerald']); assert.deepEqual(w.backend.peek(), later);
  const done = await owner(w)({ do: 'restore', name, yes: true }); assert.equal(done.status, 200, done.error);
  const s = w.backend.peek(), [was] = saved.creatures, [is] = s.creatures;
  assert.ok(s.rev > later.rev); assert.deepEqual(s.log, saved.log); assert.deepEqual(s.totals, saved.totals);
  assert.deepEqual({ ...is, bornAt: 0 }, { ...was, bornAt: 0 }); assert.equal(s.simAt - is.bornAt, saved.simAt - was.bornAt);
  assert.equal((await a.reef()).reef.creatures[0].name, 'Gerald', 'still signed in');
  assert.equal((await b.reef()).code, 'signed-out');
  const undo = done.result.split(' ').at(-1); assert.deepEqual(await w.backend.get(`snap/${undo}`), later);
  await owner(w)({ do: 'restore', name: undo, yes: true });
  assert.ok((await b.reef()).reef.creatures.some((c) => c.name === 'Newcomer'));
});

test('a whole reef can be sent back from a file, but only by the owner, and only if it opens', async () => {
  const w = world(); const a = await w.join('Ann'); await a.release('Gerald'); const file = w.backend.peek();
  file.log[0].text = 'x'.repeat(9000);
  assert.equal((await w.call('POST', 'admin', { do: 'restore', state: file, yes: true })).status, 413);
  await a.lab({ wipe: true }); assert.equal(w.backend.peek().creatures.length, 0);
  for (const bad of [{ v: 5 }, { ...file, v: VERSION + 1 }, { ...file, creatures: [{ id: 'c9' }] }]) assert.ok((await owner(w)({ do: 'restore', state: bad, yes: true })).status >= 400);
  assert.equal(w.backend.peek().creatures.length, 0);
  assert.equal((await owner(w)({ do: 'restore', state: file, yes: true })).status, 200);
  assert.equal(w.backend.peek().creatures[0].name, 'Gerald');
});

test('a reef in an older format is stored untouched before it is converted, or not converted at all', async () => {
  const w = world(); const a = await w.join('Ann'); await a.release('Gerald');
  w.backend.edit((s) => { s.v = VERSION - 1; }); const old = w.backend.peek();
  w.backend.full = true; assert.equal((await a.release('Two')).code, 'no-snapshot'); assert.deepEqual(w.backend.peek(), old);
  w.backend.full = false; await a.release('Two');
  const [key] = await w.backend.list('snap/'); assert.match(key, /before-v/); assert.deepEqual(await w.backend.get(key), old);
  w.backend.edit((s) => { s.v = VERSION + 1; }); assert.equal((await a.reef()).code, 'newer-save');
});

test('if the daily copy can’t be stored nothing is lost, and it is made as soon as it can be', async () => {
  const w = world(); const a = await w.join('Ann'); await a.release('Gerald'); const was = w.backend.peek();
  w.clock.now += DAY; w.backend.full = true;
  const loud = console.error; console.error = () => {};
  try { assert.equal((await a.reef()).code, 'no-snapshot'); } finally { console.error = loud; }
  assert.deepEqual(w.backend.peek(), was);
  w.backend.full = false; assert.equal((await a.reef()).status, 200);
  assert.deepEqual(await w.backend.get((await w.backend.list('snap/'))[0]), was);
});

test('the check spots a save it can’t carry over, and leaves a good one alone', () => {
  const s = freshReef(Date.UTC(2026, 5, 1), 7), copy = structuredClone(s);
  checkSave(s, Date.UTC(2026, 11, 1)); assert.deepEqual(s, copy);
  assert.throws(() => checkSave({ ...s, log: undefined }, 0), /complete reef/);
});
