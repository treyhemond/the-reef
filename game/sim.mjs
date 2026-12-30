// What the reef does while nobody is watching. No server runs in between visits:
// whoever turns up next calls advance(), which replays the missing hours one at a
// time from the saved state and the saved random seed.
import { BALANCE as B } from './balance.mjs';
import { DEATH_CAUSES } from './lines.mjs';
import { say, fullName, ownerName } from './log.mjs';
import { HOUR, DAY, GameError, clamp, roll, between, pick, spanText } from './util.mjs';
import { happenings } from './events.mjs';
import { nests } from './breeding.mjs';
import { firstWeek } from './firsts.mjs';
import { story, finished } from './chapters.mjs';
import { dilemmas, gift } from './dilemmas.mjs';
import { by, is, traitFrom } from './traits.mjs';
import { bonds, mourn } from './bonds.mjs';
import { records } from './records.mjs';
import { tides, backfill } from './guide.mjs';
import { dietOf, bodyOf, modernGenes, MODERN_KIND, PLANTS, DECOR, EXTRA_DECOR } from '../public/js/shared/parts.js';
import { PRIZES } from '../public/js/shared/finds.js';

export const VERSION = 7; // 4: the reef moved to Florida. 5: the field guide. 6: a better first week. 7: personalities and chapters

export function freshReef(now, seed) {
  const state = {
    v: VERSION, born: now, simAt: now, clock: 0, rng: seed >>> 0, rev: 0, seq: 0, nextId: 1,
    murk: 8, lastHunt: 0, lastFlavour: now, recentLines: {},
    players: {}, creatures: [], plants: [], decor: [], graves: [], log: [],
    totals: { released: 0, eaten: 0, dead: 0, lost: 0 },
    nests: [], event: null, lastEventAt: now, lastEventKind: null, records: {},
    guide: {}, shells: {}, sightings: {}, bottles: [], visitor: null, lastVisitorAt: now, lastVisitorKind: null,
    chapter: null, chapters: [], landmarks: {},
  };
  say(state, now, 'opened');
  return state;
}

/** Bring a reef saved by an older version up to date, keeping everyone in it. */
export function upgrade(s) {
  if (s.v === VERSION) return s;
  // Older code can't know what newer code added. Better closed than quietly mangled.
  if (s.v > VERSION) throw new GameError('newer-save', 'This reef was saved by a newer version of the game.', 503);
  s.nests ??= []; s.event ??= null; s.lastEventAt ??= s.simAt; s.lastEventKind ??= null;
  delete s.effects;
  s.records ??= {};
  for (const c of s.creatures) c.kills ??= c.meals.length;
  for (const c of [...s.creatures, ...s.graves, ...Object.values(s.records)]) c.genes = modernGenes(c.genes);
  for (const g of s.graves) g.noun = bodyOf(g.genes).noun;
  for (const it of [...s.plants, ...s.decor]) it.kind = MODERN_KIND[it.kind] ?? it.kind;
  s.shells ??= {}; s.sightings ??= {}; s.bottles ??= []; s.visitor ??= null; s.lastVisitorAt ??= s.simAt; s.lastVisitorKind ??= null;
  if (!s.guide) { s.guide = {}; backfill(s); }
  for (const p of Object.values(s.players)) p.firsts ??= s.lastEventKind && (s.event?.at ?? s.lastEventAt) > p.joinedAt ? { group: s.event?.at ?? s.lastEventAt } : {};
  for (const c of s.creatures) c.trait ??= traitFrom(s, c);
  s.chapter ??= null; s.chapters ??= []; s.landmarks ??= {};
  s.v = VERSION;
  return s;
}

export const alive = (s) => s.creatures.filter((c) => c.status === 'alive');
export const newId = (s, prefix) => `${prefix}${(s.nextId++).toString(36)}`;
const inGrace = (c, t) => t - c.bornAt < B.graceHours * HOUR;
export { inGrace };

const someDecor = (s) => {
  const { kind } = pick(s, s.decor);
  return [...DECOR, ...PRIZES, ...EXTRA_DECOR].find((d) => d.id === kind).label.toLowerCase();
};

export function bury(s, c, t, cause, extra = {}) {
  s.creatures = s.creatures.filter((o) => o !== c);
  s.totals.dead++;
  if (cause !== 'eaten' && cause !== 'lost') s.murk = clamp(s.murk + B.murkPerBody, 0, B.murkMax);
  s.graves.unshift({
    id: c.id, name: c.name, noun: bodyOf(c.genes).noun, owner: c.owner, maker: ownerName(s, c), genes: c.genes,
    plaque: c.plaque, bornAt: c.bornAt, diedAt: t, size: +c.size.toFixed(2), meals: c.meals,
    trait: c.trait, deeds: c.deeds,
    cause: DEATH_CAUSES[cause].replace('{d}', () => (extra.by ? fullName(s, extra.by) : '')),
  });
  mourn(s, c, t, extra.by);
}

// Natural causes go through here so the last few survivors can refuse.
function tryToDie(s, c, t, cause, vars) {
  if (alive(s).length <= B.survivorsFloor) {
    c.health = Math.max(c.health, 6);
    if (!c.refusedAt || t - c.refusedAt > 4 * DAY) { c.refusedAt = t; say(s, t, 'floor', { c }); }
    return;
  }
  say(s, t, cause, { c, ...vars });
  bury(s, c, t, cause);
}

// ---- Systems: each runs once per simulated hour, in this order ----------

function water(s) {
  s.murk = clamp(s.murk + B.murkPerHour + (finished(s, 'oysters') ? B.perks.murk : 0) + s.plants.length * B.murkPerPlantPerHour, 0, B.murkMax);
}

function hunger(s, t) {
  const living = alive(s);
  for (const c of living) c.hunger = clamp(c.hunger + B.hungerPerHour * c.metabolism * by(c, 'hunger'));
  let food = B.planktonPerHour + (finished(s, 'seagrass') ? B.perks.plankton : 0) + s.plants.length * B.plantFoodPerHour;
  const grazers = living
    .filter((c) => dietOf(c.genes) !== 'hunter' && c.hunger > B.grazeAbove)
    .sort((a, b) => b.hunger - a.hunger || (a.id < b.id ? -1 : 1));
  for (const c of grazers) {
    if (food <= 0) break;
    const bite = Math.min(food, B.hungerPerHour * c.metabolism * 1.05);
    c.hunger = clamp(c.hunger - bite);
    food -= bite;
  }
}

function health(s, t) {
  for (const c of alive(s)) {
    c.stress = clamp(c.stress - B.calmPerHour * by(c, 'calm') - (finished(s, 'calf') ? B.perks.calm : 0));
    if (c.hunger >= B.starvingAt) c.health -= B.starveDamage;
    if (s.murk >= B.murkHurtsAt) c.health -= B.murkDamage;
    if (c.stress >= B.stressHurtsAt && c.hunger > 70) c.health -= B.stressDamage;
    if (c.hunger < B.healBelowHunger && s.murk < B.murkHurtsAt) c.health += B.healPerHour;
    c.health = clamp(c.health);
    if (c.health <= 0) {
      const cause = c.stress >= B.stressHurtsAt ? 'nerves' : c.hunger >= B.starvingAt ? 'starved' : 'sick';
      tryToDie(s, c, t, cause);
    }
  }
}

function growth(s, t) {
  for (const c of alive(s)) {
    const before = c.size;
    if (c.size < B.adultSize && c.hunger < 70) c.size = Math.min(B.adultSize, c.size + B.growPerHour * by(c, 'growth'));
    if (before < B.adultSize && c.size >= B.adultSize) say(s, t, 'grown', { c });
    const left = c.bornAt + c.lifespan * DAY - t;
    if (!c.elder && left < c.lifespan * DAY * 0.25) { c.elder = true; say(s, t, 'elder', { c }); }
    if (left <= 0) tryToDie(s, c, t, 'oldAge', { x: spanText(t - c.bornAt) });
  }
}

function hunting(s, t) {
  if (t - s.lastHunt < B.huntCooldownHours * HOUR) return;
  const shelter = 1 - Math.min(B.shelterMax, s.decor.length * B.shelterPerDecor + (finished(s, 'coral') ? B.perks.shelter : 0));
  for (const c of alive(s)) {
    const diet = dietOf(c.genes);
    const above = diet === 'hunter' ? B.huntAboveHunger : diet === 'omnivore' ? B.omnivoreHuntsAbove : 101;
    const slow = is(c, 'gentle') ? B.traits.gentle.bite : 0;
    if (c.hunger < above + slow || inGrace(c, t)) continue;
    if (roll(s) > B.huntChance * (c.hunger / 100) * shelter) continue;
    const living = alive(s);
    if (living.length <= B.survivorsFloor) return;
    const menu = living.filter((d) => d !== c && !inGrace(d, t) && d.size < c.size * B.preySizeRatio && (d.id !== c.friend || c.hunger >= B.betrayAbove) && (!is(d, 'brave') || roll(s) < B.traits.brave.prey));
    if (!menu.length) continue;
    const enemy = menu.find((o) => o.id === c.grudge?.id);
    const d = enemy && roll(s) < B.grudgeFirst ? enemy : pick(s, menu);
    const how = d === enemy ? 'revenge' : d.id === c.friend ? 'betrayed' : d.owner === c.owner && c.owner !== 'all' ? 'eatenFamily' : 'eaten';
    say(s, t, how, { c, d, player: s.players[c.owner] });
    bury(s, d, t, 'eaten', { by: c });
    s.totals.eaten++;
    s.lastHunt = t;
    c.hunger = clamp(c.hunger - B.mealHunger);
    c.size = Math.min(B.maxSize, c.size + B.sizePerMeal);
    c.kills = (c.kills ?? 0) + 1;
    c.meals.push(fullName(s, d));
    if (c.meals.length > 6) c.meals.shift();
    for (const w of alive(s)) if (w !== c) w.stress = clamp(w.stress + 8);
    return;
  }
}

export function goMissing(s, c, t) {
  c.status = 'missing';
  c.missingSince = t;
  c.backAt = t + between(s, B.missingHours) * HOUR;
  c.returns = roll(s) < (is(c, 'escape') ? B.escapeReturns : B.returnChance) + (finished(s, 'marker') ? B.perks.returns : 0);
}

export const canGoMissing = (s) =>
  s.creatures.filter((c) => c.status === 'missing').length < B.missingMaxAtOnce && alive(s).length > B.survivorsFloor;

function wandering(s, t) {
  for (const c of [...s.creatures]) {
    if (c.status === 'missing') {
      if (t < c.backAt) continue;
      if (c.returns) {
        c.status = 'alive';
        c.hunger = clamp(c.hunger, 20, 60); // it found something. Best not to ask what.
        c.stress = 0;
        c.longestAway = Math.max(c.longestAway ?? 0, t - c.missingSince);
        say(s, t, 'returned', { c, x: spanText(t - c.missingSince) });
        delete c.backAt; delete c.returns; delete c.missingSince;
        if (c.souvenir) { delete c.souvenir; const x = gift(s, t); if (x) say(s, t, 'souvenir', { c, x }); }
      } else {
        say(s, t, 'lost', { c });
        s.totals.lost++;
        bury(s, c, t, 'lost');
      }
    } else if (!inGrace(c, t) && roll(s) < B.missingChance * by(c, 'missing') * (1 + c.stress / 25) && canGoMissing(s)) {
      say(s, t, 'missing', { c });
      goMissing(s, c, t);
    }
  }
}

function plants(s, t) {
  for (const p of [...s.plants]) {
    if (t < p.diesAt) continue;
    s.plants = s.plants.filter((o) => o !== p);
    const label = PLANTS.find((k) => k.id === p.kind).label.toLowerCase();
    say(s, t, 'plantGone', { x: `${s.players[p.owner]?.name ?? 'Somebody'}’s ${label}` });
  }
}

function flavour(s, t) {
  if (t - s.lastFlavour < B.flavourEveryHours * HOUR || roll(s) > 0.3) return;
  s.lastFlavour = t;
  const living = alive(s);
  if (!living.length) { if (roll(s) < 0.25) say(s, t, 'empty'); return; }
  const c = pick(s, living);
  const others = living.filter((o) => o !== c);
  const r = roll(s);
  if (s.decor.length && r < 0.2) say(s, t, 'flavourDecor', { c, x: `the ${someDecor(s)}` });
  else if (others.length && c.hunger > 60 && r < 0.6) say(s, t, 'flavourHungry', { c, d: pick(s, others) });
  else if (others.length && r < 0.65) say(s, t, 'flavourPair', { c, d: pick(s, others) });
  else say(s, t, 'flavour', { c });
}

const events = (s, t) => happenings(s, t, { goMissing, canGoMissing });

// Anything else that should happen by itself slots in here.
export const SYSTEMS = [water, events, hunger, health, growth, hunting, wandering, firstWeek, nests, bonds, dilemmas, story, plants, tides, records, flavour];

/** Bring the reef up to `now`. Returns true if any time passed (so it needs saving). */
export function advance(s, now) {
  let changed = false;
  while (s.simAt + HOUR <= now) {
    s.simAt += HOUR;
    const t = s.simAt - Math.floor(roll(s) * HOUR); // events land somewhere within the hour
    for (const system of SYSTEMS) system(s, t);
    changed = true;
  }
  return changed;
}
