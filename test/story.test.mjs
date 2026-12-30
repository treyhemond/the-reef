import test from 'node:test';
import assert from 'node:assert/strict';
import { world } from './helpers.mjs';
import { VERSION, advance, freshReef, bury } from '../game/sim.mjs';
import { addPlayer, act, viewFor, FREE } from '../game/rules.mjs';
import { DILEMMAS, pose, dilemmas } from '../game/dilemmas.mjs';
import { startChapter, contribute, story } from '../game/chapters.mjs';
import { resume } from '../game/snapshots.mjs';
import { LINES } from '../game/lines.mjs';
import { BALANCE as B } from '../game/balance.mjs';
import { HOUR, DAY, dayKey } from '../game/util.mjs';
import { randomGenes } from '../public/js/shared/parts.js';
import { TRAITS, CHAPTERS, STAGES } from '../public/js/shared/story.js';

const T = Date.UTC(2026, 0, 6, 15);
let n = 0;
function reefOf(seed, traits, diets = []) {
  const s = freshReef(T - 5 * DAY, seed), p = addPlayer(s, T - 5 * DAY, { name: 'Ann', pin: null }); s.simAt = T; p.activeAt = T;
  traits.forEach((trait, i) => { act(s, p, T, { actId: `story-${n++}-aaaa`, type: 'release', name: `N${i}`, genes: randomGenes(Math.random, diets[i] ?? 'grazer') }); p.day = null; Object.assign(s.creatures.at(-1), { trait, bornAt: T - 3 * DAY, hunger: 50, size: 1 }); });
  s.chapter = null; return { s, p };
}
const CAST = { thief: ['thief'], greedy: ['greedy'], escape: ['escape'], clingy: ['clingy'], grumpy: ['grumpy'], dramatic: ['dramatic'], brave: ['brave'], gentle: ['gentle'] };

test('every choice in every dilemma works, says something, leaves a mark and never kills', () => {
  const said = new Set();
  for (const [kind, q] of Object.entries(DILEMMAS)) for (const choice of Object.keys(q.choices)) for (let seed = 1; seed <= 30; seed++) {
    const { s, p } = reefOf(seed, [CAST[kind]?.[0] ?? 'brave', 'gentle', 'gentle', 'gentle'], [, 'hunter', 'hunter']);
    act(s, p, T, { actId: `story-${n++}-aaaa`, type: 'decorate', kind: 'cone' }); p.day = null;
    for (const c of s.creatures) c.health = 12;
    assert.ok(pose(s, p, T, kind), kind);
    const { ask } = viewFor(s, p, T).me; assert.doesNotMatch(JSON.stringify(ask), /\{\w\}|undefined/); assert.equal(ask.choices.length, 2);
    const id = ask.c, before = p.day?.used ?? 0, out = FREE.answer(s, p, T, { id: ask.id, choice });
    assert.equal(p.day?.used ?? 0, before, 'free'); assert.equal(p.ask, null); said.add(s.log.at(-1).kind);
    assert.deepEqual(FREE.answer(s, p, T, { id: ask.id, choice }).message, out.message, 'a retry is harmless');
    const c = s.creatures.find((o) => o.id === id); assert.equal(c.deeds.length, 1); assert.doesNotMatch(c.deeds[0] + out.message, /\{\w\}|undefined/);
    for (const o of s.creatures) for (const k of ['health', 'hunger', 'stress']) assert.ok(o[k] >= (k === 'health' ? 10 : 0) && o[k] <= 100, `${kind} ${choice} ${k} ${o[k]}`);
  }
  assert.deepEqual(Object.keys(LINES).filter((k) => /^dil/.test(k) && k !== 'dilLeft' && !said.has(k)), []);
});

test('an unanswered dilemma settles itself; one about somebody who has died goes away', () => {
  const { s, p } = reefOf(4, ['greedy', 'gentle', 'gentle', 'gentle', 'gentle']);
  pose(s, p, T, 'greedy'); const { id } = p.ask, c = s.creatures.find((o) => o.id === p.ask.c);
  dilemmas(s, T + (B.askHours - 1) * HOUR); assert.ok(p.ask);
  dilemmas(s, T + (B.askHours + 1) * HOUR); assert.equal(p.ask, null); assert.equal(c.deeds.length, 1); assert.ok(s.log.some((e) => e.kind === 'dilLeft'));
  assert.throws(() => FREE.answer(s, p, T, { id, choice: 'let' }), { code: 'over' });
  pose(s, p, T, 'greedy'); const again = p.ask, gone = s.creatures.find((o) => o.id === again.c); gone.deeds = ['Lived']; bury(s, gone, T, 'oldAge'); assert.equal(viewFor(s, p, T).me.ask, null);
  assert.throws(() => FREE.answer(s, p, T, { id: again.id, choice: 'let' }), { code: 'over' });
  assert.deepEqual(s.graves[0].deeds, ['Lived']); assert.equal(s.graves[0].trait, gone.trait);
});

test('answers are checked: yours, real, and only once', async () => {
  const w = world(), [a, b] = [await w.join('Ann'), await w.join('Bo')];
  await a.release('Gus'); await a.release('Gil'); await b.release('Bofish'); w.clock.now += 14 * HOUR;
  assert.equal((await a.lab({ ask: 'hook' })).status, 200); const { ask } = (await a.reef()).reef.me; assert.ok(ask); assert.equal((await b.reef()).reef.me.ask, null);
  assert.equal((await b.free('answer', { id: ask.id, choice: 'pull' })).code, 'over');
  for (const choice of ['constructor', '', 'nope']) assert.equal((await a.free('answer', { id: ask.id, choice })).code, 'bad-kind');
  const rs = await Promise.all([1, 2, 3].map(() => a.free('answer', { id: ask.id, choice: 'pull' }))); assert.ok(rs.every((r) => r.status === 200));
  assert.equal(w.backend.peek().log.filter((e) => e.kind === 'dilHookPull').length, 1);
});

test('people who are around get asked every few days, and people who aren’t don’t', () => {
  let asked = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const { s, p } = reefOf(seed, ['greedy', 'brave', 'gentle', 'thief']); let last = null;
    for (let h = 1; h <= 30 * 24; h++) { const t = T + h * HOUR; p.activeAt = t; advance(s, t); for (const c of s.creatures) Object.assign(c, { hunger: 20, health: 100 }); if (p.ask && p.ask.id !== last) { last = p.ask.id; asked++; p.ask = null; } }
    const quiet = reefOf(seed, ['greedy']); advance(quiet.s, T + 30 * DAY); assert.ok((quiet.p.askedAt ?? T) - T <= B.askActiveDays * DAY); assert.equal(quiet.p.ask ?? null, null);
  }
  assert.ok(asked / 20 > 7 && asked / 20 < 16, `${asked / 20} a month`);
});

test('a chapter: everything counts, the right thing triples, and three stages stay for good', () => {
  const { s, p } = reefOf(2, ['brave']); startChapter(s, T); const ch = s.chapter;
  assert.equal(ch.kind, 'calf', 'January'); assert.equal(dayKey(ch.endsAt), '2026-02-01');
  assert.equal(act(s, p, T, { actId: 'story-feed-1', type: 'feed' }).story, 3); assert.equal(act(s, p, T, { actId: 'story-plant-1', type: 'plant', kind: 'grass' }).story, 1);
  act(s, p, T, { actId: 'story-feed-1', type: 'feed' }); assert.equal(ch.done, 4, 'a retry isn’t help');
  while (!ch.doneAt) contribute(s, p, T, 'feed');
  assert.equal(s.landmarks.calf, STAGES); assert.equal(ch.done, ch.goal); assert.equal(s.log.filter((e) => e.kind === 'chapterStage').length, STAGES); assert.match(s.log.at(-1).text, /Ann/);
  assert.equal(contribute(s, p, T, 'feed'), 0); assert.equal(ch.endsAt, T + B.chapterRestDays * DAY);
  story(s, ch.endsAt + HOUR); assert.equal(s.chapter, null); assert.equal(s.chapters[0].by[p.id], ch.goal);
  p.activeAt = ch.endsAt; story(s, ch.endsAt + 2 * HOUR); assert.equal(s.chapter.kind, 'oysters', 'February, and never the same one twice');
});

test('a chapter that runs out keeps what was reached and can be picked up later', () => {
  const { s, p } = reefOf(2, ['brave']); startChapter(s, T, 'seagrass'); const ch = s.chapter;
  while (ch.stage < 1) contribute(s, p, T, 'plant');
  story(s, ch.endsAt); assert.equal(s.chapter, null); assert.equal(s.landmarks.seagrass, 1); assert.equal(s.log.at(-1).kind, 'chapterShort');
  startChapter(s, T, 'seagrass'); assert.equal(s.chapter.stage, 1); assert.ok(s.chapter.done >= s.chapter.goal / 3);
  s.chapter = null; for (const c of CHAPTERS) s.landmarks[c.id] = STAGES; assert.equal(startChapter(s, T), false, 'and one day they’re all done');
});

test('late in a month a chapter takes the next month too, and shrinks if people drift off without finishing itself', () => {
  const late = Date.UTC(2026, 11, 30, 4), { s, p } = reefOf(2, ['brave']); for (const name of ['Bo', 'Cy']) addPlayer(s, T, { name, pin: null }); for (const o of Object.values(s.players)) o.activeAt = late;
  startChapter(s, late); assert.equal(dayKey(s.chapter.endsAt), '2027-02-01'); assert.equal(s.chapter.kind, 'calf');
  const { goal } = s.chapter; s.chapter.done = goal - 1; for (const o of Object.values(s.players)) o.activeAt = 0; story(s, late + 20 * DAY);
  assert.equal(s.chapter.doneAt, null); assert.equal(s.chapter.done, goal - 1); assert.ok(s.chapter.goal > s.chapter.done); assert.ok(p);
});

test('whoever walks in after a chapter has ended finds the next one waiting', async () => {
  const w = world(), a = await w.join('Ann'); await a.release('Gus'); assert.equal((await a.visit()).reef.story.chapter, null, 'not on the first day');
  w.clock.now += 40 * DAY; const { reef } = await a.visit(); assert.ok(reef.story.chapter); assert.ok(reef.story.chapter.endsAt > w.clock.now);
});

test('traits: everyone has one, babies often inherit, and a reef from before gets them once and for all', async () => {
  const w = world(), a = await w.join('Ann'); await a.release('Gus'); await a.release('Gil');
  w.backend.edit((s) => { s.v = 6; for (const c of s.creatures) delete c.trait; for (const k of ['chapter', 'chapters', 'landmarks']) delete s[k]; });
  const old = w.backend.peek(); const one = (await a.act('feed')).reef.creatures.map((c) => c.trait);
  assert.ok(one.every((t) => TRAITS.some((x) => x.id === t))); assert.equal(w.backend.peek().v, VERSION);
  w.backend.edit((s) => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, old, { rev: s.rev }); }); assert.deepEqual((await a.act('feed')).reef.creatures.map((c) => c.trait), one);
});

test('restoring an old copy pauses a dilemma and a chapter instead of running them out', () => {
  const { s, p } = reefOf(4, ['greedy']); startChapter(s, T); pose(s, p, T, 'greedy'); const left = s.chapter.endsAt - T;
  resume(s, T + 90 * DAY); assert.equal(s.chapter.endsAt - s.simAt, left); assert.equal(p.ask.endsAt - s.simAt, B.askHours * HOUR);
  advance(s, s.simAt + 2 * HOUR); assert.ok(p.ask && s.chapter);
});
