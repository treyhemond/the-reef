import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { act, viewFor } from '../game/rules.mjs';
import { HOUR, DAY, nextMidnight, dayKey } from '../game/util.mjs';
import { cleanText } from '../public/js/shared/parts.js';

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
  assert.equal((await w.backend.list('snap/')).length, 1);
});
