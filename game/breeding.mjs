// Two residents go behind the big rock. A day or so later, something comes out.
import { BALANCE as B } from './balance.mjs';
import { say, fullName } from './log.mjs';
import { note } from './guide.mjs';
import { traitFor } from './traits.mjs';
import { HOUR, clamp, roll, between, pick } from './util.mjs';
import { SPECIES, TONES, LIMITS, bodyOf, article } from '../public/js/shared/parts.js';

export function mixGenes(s, a, b) {
  // A baby is always a real animal, so it takes after one parent. Now and then, neither.
  const odd = roll(s) < B.oddBabyChance, from = roll(s) < 0.5 ? a : b, others = SPECIES.filter((x) => x.id !== a.species && x.id !== b.species);
  const g = { species: odd ? pick(s, others).id : from.species, tone: odd || roll(s) < B.mutationChance ? Math.floor(roll(s) * TONES) : from.tone };
  for (const k of ['length', 'heft']) g[k] = Math.round(clamp((a[k] + b[k]) / 2 + (roll(s) - 0.5) * (odd ? 110 : 36)));
  return { genes: g, odd };
}

/** "Gerald" + "Brenda" = "Gernda". It answers to this until its owner thinks of something better. */
export function blendNames(a, b) {
  const x = [...a.split(' ')[0]], y = [...b.split(' ').at(-1)];
  const joined = [...x.slice(0, Math.ceil(x.length / 2)), ...y.slice(Math.floor(y.length / 2))].slice(0, LIMITS.creatureName).join('');
  return joined.length > 1 && joined !== a && joined !== b ? joined : `${joined} II`.trim().slice(0, LIMITS.creatureName);
}

export const nestOf = (s, id) => s.nests.find((n) => n.a === id || n.b === id);

/** Why this one is not available, or null if it is. */
export function notInTheMood(s, c, now) {
  if (c.status !== 'alive') return 'missing';
  if (nestOf(s, c.id)) return 'taken';
  if (c.size < B.breedMinSize) return 'young';
  if (now - (c.bredAt ?? -Infinity) < B.breedRestDays * 24 * HOUR) return 'resting';
  if (c.hunger >= B.breedMaxHunger) return 'hungry';
  if (c.stress >= 50 || c.health < 40) return 'unwell';
  return null;
}

export function nests(s, t) {
  for (const n of [...s.nests]) {
    if (t < n.dueAt) continue;
    s.nests = s.nests.filter((o) => o !== n);
    const [a, b] = [n.a, n.b].map((id) => s.creatures.find((c) => c.id === id && c.status === 'alive'));
    const player = s.players[n.by];
    if (!a || !b) { if (a || b) say(s, t, 'breedOff', { c: a ?? b }); continue; }
    a.bredAt = b.bredAt = t;
    if (roll(s) < B.breedFailChance || s.creatures.length >= B.maxCreatures) { say(s, t, 'breedFail', { c: a, d: b }); continue; }
    const room = B.maxCreaturesPerPlayer - s.creatures.filter((c) => c.owner === n.by).length;
    const count = room > 1 && s.creatures.length + 1 < B.maxCreatures && roll(s) < B.twinChance ? 2 : 1;
    const babies = [];
    for (let i = 0; i < count; i++) {
      const { genes, odd } = mixGenes(s, a.genes, b.genes);
      const c = {
        id: `c${(s.nextId++).toString(36)}`, owner: n.by, name: i ? blendNames(b.name, a.name) : blendNames(a.name, b.name), plaque: '', genes, trait: traitFor(s, [a, b]), unnamed: true, odd,
        parents: [a, b].map((p) => ({ id: p.id, owner: p.owner, text: fullName(s, p) })),
        status: 'alive', bornAt: t, size: B.startSize, hunger: B.startHunger, health: 100, stress: 0,
        metabolism: +clamp((a.metabolism + b.metabolism) / 2 + (roll(s) - 0.5) * 0.2, 0.75, 1.3).toFixed(3),
        lifespan: +between(s, B.lifespanDays).toFixed(2), meals: [],
      };
      s.creatures.push(c); babies.push(c); note(s, c, t);
    }
    for (const p of [a, b]) p.babies = (p.babies ?? 0) + count;
    s.totals.born = (s.totals.born ?? 0) + count;
    const kind = count > 1 ? 'bornTwins' : babies[0].odd ? 'bornOdd' : 'born';
    say(s, t, kind, { c: a, d: b, player, x: count > 1 ? `${babies[0].name} and ${babies[1].name}` : `${article(bodyOf(babies[0].genes).noun)} ${bodyOf(babies[0].genes).noun} called ${babies[0].name}`, who: [babies[0].id] });
  }
}
