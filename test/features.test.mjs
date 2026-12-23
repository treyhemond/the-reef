import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { records } from '../game/records.mjs';
import { act } from '../game/rules.mjs';
import { BALANCE as B } from '../game/balance.mjs';
import { HOUR, DAY } from '../game/util.mjs';
import { SPECIES, validGenes } from '../public/js/shared/parts.js';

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

test('a reef saved by the first version opens with everyone still in it', async () => {
  const w = world(); const a = await w.join('Ann'); await a.release('Old friend');
  w.backend.edit((s) => { s.v = 1; s.effects = {}; for (const k of ['nests', 'event', 'lastEventAt', 'lastEventKind', 'records']) delete s[k]; delete s.players.p1.day.breed; delete s.players.p1.day.help; });
  const r = await a.reef(); assert.equal(r.status, 200); assert.equal(r.reef.creatures[0].name, 'Old friend'); assert.equal(r.reef.me.breedsLeft, 1);
  assert.equal((await a.act('plant', { kind: 'grass', x: 0.4 })).status, 200);
  w.clock.now += 10 * DAY; assert.equal((await a.reef()).status, 200);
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

test('shells: three a day, only your own, free, and a retry finds the same one', async () => {
  const w = world(); const [a, b] = [await w.join('Ann'), await w.join('Bo')];
  const { reef } = await a.reef(); assert.equal(reef.me.shells.length, B.shellsPerDay);
  assert.ok(reef.me.shells.every((x) => x.x > 0 && x.x < 1 && !('kind' in x)));
  const id = reef.me.shells[0].id, one = await a.free('dig', { id }), again = await a.free('dig', { id });
  assert.equal(one.status, 200); assert.equal(again.outcome.shell, one.outcome.shell);
  assert.equal(again.reef.me.shells.length, B.shellsPerDay - 1); assert.equal(again.reef.me.actionsLeft, B.actionsPerDay);
  assert.deepEqual(again.reef.me.shellsHad, { [one.outcome.shell]: 1 });
  assert.equal(again.reef.guide.shells[one.outcome.shell].n, 1); assert.equal((await b.reef()).reef.me.shells.length, B.shellsPerDay);
  assert.equal((await a.free('dig', { id: '2020-01-01.0' })).code, 'tide'); assert.equal((await a.free('dig', {})).code, 'tide');
  w.clock.now += DAY; const next = (await a.reef()).reef.me.shells; assert.equal(next.length, B.shellsPerDay); assert.notEqual(next[0].id, id);
  assert.equal((await a.free('dig', { id: reef.me.shells[1].id })).code, 'tide');
});

test('bottles: one a day, cleaned up, yours to take back, gone in a few days', async () => {
  const w = world(); const [a, b] = [await w.join('Ann'), await w.join('Bo')];
  assert.equal((await a.free('bottle', { text: ' \u200b ' })).code, 'empty');
  const sent = await a.free('bottle', { text: `hi\u202E <b>${'x'.repeat(300)}`, actId: 'bottle-1' }); assert.equal(sent.status, 200);
  assert.equal((await a.free('bottle', { text: 'hi', actId: 'bottle-1' })).status, 200, 'a retry is harmless');
  assert.equal((await a.free('bottle', { text: 'two', actId: 'bottle-2' })).code, 'bottle-limit');
  const [seen] = (await b.reef()).reef.bottles; assert.equal(seen.text.length, 140); assert.ok(!seen.text.includes('\u202E')); assert.ok(!('actId' in seen));
  assert.equal((await b.free('bottle', { remove: seen.id })).code, 'not-yours');
  assert.equal((await b.free('bottle', { text: 'hello back' })).reef.bottles.length, 2);
  assert.equal((await a.free('bottle', { remove: seen.id })).reef.bottles.length, 1);
  assert.equal((await a.reef()).reef.me.actionsLeft, B.actionsPerDay);
  assert.equal((await a.free('constructor')).code, 'bad-request');
  w.clock.now += (B.bottleDays + 1) * DAY; assert.equal((await a.reef()).reef.bottles.length, 0);
});

test('a giant is seen by whoever is there, and credited to the first', async () => {
  const w = world(); const [a, b, c] = [await w.join('Ann'), await w.join('Bo'), await w.join('Cy')];
  await a.lab({ visitor: 'sawfish' }); await b.reef(); await b.reef(); await a.visit();
  const s = w.backend.peek(); assert.deepEqual(s.visitor.seen, ['p2', 'p1']); assert.equal(s.sightings.sawfish.by, 'p2'); assert.equal(s.sightings.sawfish.n, 1);
  assert.equal(s.log.filter((e) => e.kind === 'sighted').length, 1);
  w.clock.now += (B.visitorHours + 1) * HOUR; const { reef } = await c.reef(); assert.equal(reef.visitor, null); assert.equal(reef.guide.visitors.sawfish.n, 1);
  assert.equal((await a.lab({ visitor: 'kraken' })).code, 'bad-request');
});

test('the field guide credits the first of each, and prizes stay locked until it’s full enough', async () => {
  const w = world(); const [a, b] = [await w.join('Ann'), await w.join('Bo')]; const genes = { species: 'manatee', tone: 0, length: 50, heft: 50 };
  assert.match((await a.release('Gus', { genes })).outcome.message, /first manatee/); assert.doesNotMatch((await b.release('Gil', { genes })).outcome.message, /first/);
  const page = (await b.reef()).reef.guide.animals.manatee; assert.deepEqual([page.by, page.name, page.n], ['p1', 'Gus', 2]);
  assert.equal((await a.act('decorate', { kind: 'airboat' })).code, 'locked');
  w.backend.edit((s) => { for (const x of SPECIES.slice(0, 8)) s.guide[x.id] ??= { at: 0, by: 'p1', name: 'x', n: 1 }; });
  assert.equal((await a.act('decorate', { kind: 'airboat' })).status, 200); assert.equal((await a.act('decorate', { kind: 'tiki' })).code, 'locked');
});

test('a reef from before the field guide gets one, filled in from everyone who has lived there', async () => {
  const w = world(); const a = await w.join('Ann'); await a.release('One', { genes: { species: 'gar', tone: 0, length: 50, heft: 50 } });
  w.backend.edit((s) => {
    s.v = 4; for (const k of ['guide', 'shells', 'sightings', 'bottles', 'visitor', 'lastVisitorAt', 'lastVisitorKind']) delete s[k]; delete s.players.p1.day.shells; delete s.players.p1.day.bottle;
    s.graves.push({ id: 'z', name: 'Late', noun: 'octopus', owner: 'p1', maker: 'Ann', genes: { species: 'octopus', tone: 0, length: 50, heft: 50 }, plaque: '', bornAt: 5, diedAt: 9, size: 1, meals: [], cause: 'Hunger' });
  });
  const { reef, status } = await a.reef(); assert.equal(status, 200); assert.deepEqual(Object.keys(reef.guide.animals).sort(), ['gar', 'octopus']); assert.equal(reef.guide.animals.octopus.name, 'Late');
  assert.equal((await a.free('dig', { id: reef.me.shells[0].id })).status, 200); w.clock.now += 9 * DAY; assert.equal((await a.reef()).status, 200);
});
