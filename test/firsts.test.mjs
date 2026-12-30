import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { VERSION, advance, freshReef } from '../game/sim.mjs';
import { addPlayer, act } from '../game/rules.mjs';
import { startEvent } from '../game/events.mjs';
import { BALANCE as B } from '../game/balance.mjs';
import { HOUR, DAY } from '../game/util.mjs';
import { randomGenes } from '../public/js/shared/parts.js';
import { SHELLS } from '../public/js/shared/finds.js';
import { headlines } from '../public/js/shared/news.js';

const T = Date.UTC(2026, 4, 1);
let n = 0;
const start = (seed, names, each = 2) => {
  const s = freshReef(T, seed), ps = names.map((name) => addPlayer(s, T, { name, pin: null }));
  for (const p of ps) for (let i = 0; i < each; i++) { act(s, p, T, { actId: `first-${n++}-aaaa`, type: 'release', name: `${p.name}${i}`, genes: randomGenes(Math.random, 'grazer') }); p.day = null; }
  return { s, ps };
};
/** Everyone looks in every few hours. */
const live = (s, ps, days, look) => { for (let h = 1; h <= days * 24; h++) { if (h % 6 === 0) for (const p of ps) p.activeAt = T + h * HOUR; advance(s, T + h * HOUR); look?.(); } };

test('each new player gets one scare in their first days, and it always ends well', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { s, ps } = start(seed, ['Ann', 'Bo']), scared = new Map();
    live(s, ps, 5, () => { for (const c of s.creatures) if (c.status === 'missing' && c.missingSince === s.players[c.owner]?.firsts.scare) scared.set(c.owner, c.id); });
    for (const p of ps) {
      assert.ok(scared.has(p.id), `seed ${seed}: ${p.name} had no scare`);
      const id = scared.get(p.id), back = s.log.filter((e) => e.kind === 'returned' && e.who[0] === id);
      assert.ok(back.length, `seed ${seed}: it didn’t come back`); assert.ok(back[0].t - p.firsts.scare <= (B.firstScareAway[1] + 1) * HOUR);
      assert.ok(p.firsts.scare - T >= B.graceHours * HOUR);
    }
  }
});

test('the only animal in the reef is never the one to go', () => {
  const { s, ps } = start(3, ['Ann'], 1); s.nextId = 50;
  for (let h = 1; h <= 29; h++) advance(s, T + h * HOUR);
  assert.equal(s.creatures[0].status, 'alive'); assert.equal(ps[0].firsts.scare, undefined);
});

test('a new player gets a group event within days, together with whoever else is new', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const { s, ps } = start(seed, ['Ann', 'Bo']);
    live(s, ps, 3);
    for (const p of ps) assert.ok(p.firsts.group - T <= 3 * DAY, `seed ${seed}`);
    assert.equal(ps[0].firsts.group, ps[1].firsts.group);
  }
});

test('the first dig is something the reef has never seen, and a retry finds the same thing', async () => {
  const w = world(), a = await w.join('Ann');
  w.backend.edit((s) => { for (const x of SHELLS.slice(0, 7)) s.shells[x.id] = { at: 0, by: 'p1', n: 1 }; });
  for (const who of [a, await w.join('Bo'), await w.join('Cy')]) {
    const id = (await who.reef()).reef.me.shells[0].id, one = await who.free('dig', { id });
    assert.equal(one.outcome.first, true); assert.equal((await who.free('dig', { id })).outcome.shell, one.outcome.shell);
  }
  const d = await w.join('Di'); assert.equal((await d.free('dig', { id: (await d.reef()).reef.me.shells[0].id })).status, 200, 'and with nothing left to find it’s an ordinary shell');
});

test('people who have drifted off don’t count towards an event, even once it has begun', () => {
  const { s, ps } = start(9, ['Ann', 'Bo', 'Cy', 'Di']); s.simAt = T;
  startEvent(s, 'bloom', T); const { need } = s.event; assert.ok(need >= 6); s.event.done = 1;
  for (let h = 1; h <= 80; h++) { ps[0].activeAt = ps[1].activeAt = T + h * HOUR; advance(s, T + h * HOUR); }
  assert.equal(s.event.need, 4); assert.equal(s.event.done, 1);
  s.event.done = 3; s.event.need = 4; for (const p of ps) p.activeAt = 0; advance(s, T + 81 * HOUR); assert.equal(s.event.need, 4, 'the last turn is always somebody’s');
});

test('a reef from before this opens, and nobody who already had an event is given another', async () => {
  const w = world(), a = await w.join('Ann'); await a.release('Gus'); await a.lab({ event: 'egg' }); await w.join('Bo');
  const who = (s, name) => Object.values(s.players).find((p) => p.name === name);
  w.backend.edit((s) => { s.v = 5; for (const p of Object.values(s.players)) delete p.firsts; who(s, 'Ann').joinedAt -= HOUR; who(s, 'Bo').joinedAt += HOUR; });
  await w.join('Cy');
  const s = w.backend.peek(); assert.equal(s.v, VERSION); assert.ok(who(s, 'Ann').firsts.group); assert.deepEqual(who(s, 'Bo').firsts, {}); assert.deepEqual(who(s, 'Cy').firsts, {});
});

test('the news is the last day’s biggest, in order, without repeating itself', () => {
  const log = [['eaten', 30], ['feed', 20], ['eaten', 9], ['hat', 8], ['hat', 7], ['hat', 6], ['born', 5], ['flavour', 1]].map(([kind, ago], seq) => ({ seq, kind, t: T - ago * HOUR, text: kind }));
  assert.deepEqual(headlines(log, T).map((e) => e.seq), [2, 4, 5, 6]); assert.deepEqual(headlines([], T), []);
});
