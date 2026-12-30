// Things that happen to everyone. One at a time, spread over days, so friends who are
// never online together can still deal with it together. Each helper spends a daily action.
import { BALANCE as B } from './balance.mjs';
import { say, namesList } from './log.mjs';
import { note } from './guide.mjs';
import { traitFor } from './traits.mjs';
import { HOUR, DAY, clamp, roll, between, pick, watched } from './util.mjs';
import { DECOR, PLANTS, randomGenes, bodyOf, dietOf, article } from '../public/js/shared/parts.js';

export const EVERYONE = 'all'; // owner of things nobody in particular is to blame for

const aliveIn = (s) => s.creatures.filter((c) => c.status === 'alive');
const itemWord = (list, kind) => list.find((k) => k.id === kind)?.label.toLowerCase() ?? 'something';
const helperNames = (s, e) => namesList(Object.keys(e.helpers).map((id) => s.players[id]?.name).filter(Boolean));
const newId = (s, prefix) => `${prefix}${(s.nextId++).toString(36)}`;
const EGG_NAMES = ['Whoopsie', 'Community Gerald', 'Our Problem', 'Subject 1', 'Consequences', 'Group Project', 'The Deposit', 'Surprise', 'Joint Custody', 'Lost Property', 'Committee', 'Unclaimed', 'It'];

export const EVENTS = {
  storm: {
    hours: () => B.stormWarningHours,
    can: (s) => s.plants.length + s.decor.length >= 2,
    help(s, e) { return e.done >= e.need ? 'Everything is tied down. Mostly to other things.' : 'You tied something down. It looks betrayed.'; },
    end(s, e, t, { goMissing, canGoMissing }) { // it arrives
      const force = 1 - B.stormPrepMax * Math.min(1, e.done / e.need);
      const lost = [];
      for (const p of [...s.plants]) if (roll(s) < B.stormPlantLoss * force) { s.plants = s.plants.filter((o) => o !== p); lost.push(itemWord(PLANTS, p.kind)); }
      for (const d of [...s.decor]) if (roll(s) < B.stormDecorLoss * force) { s.decor = s.decor.filter((o) => o !== d); lost.push(itemWord(DECOR, d.kind)); }
      for (const c of aliveIn(s)) c.stress = clamp(c.stress + B.stormStress * force);
      s.murk = clamp(s.murk - B.stormRinse, 0, B.murkMax);
      if (e.done >= e.need) say(s, t, 'stormHeld', { x: helperNames(s, e) });
      else if (lost.length) say(s, t, 'stormHit', { x: namesList([...new Set(lost)].slice(0, 4).map((w) => (lost.filter((l) => l === w).length > 1 ? `${lost.filter((l) => l === w).length} × ${w}` : `the ${w}`))) });
      else say(s, t, 'stormMissed');
      for (let i = 0; i < 2; i++) {
        if (roll(s) > B.stormBlownAway * force || !canGoMissing(s)) continue;
        const c = pick(s, aliveIn(s)); say(s, t, 'blownAway', { c }); goMissing(s, c, t);
      }
      if (roll(s) < B.stormGift && s.decor.filter((d) => d.owner === EVERYONE).length < 3) {
        const kind = pick(s, DECOR);
        s.decor.push({ id: newId(s, 'd'), kind: kind.id, owner: EVERYONE, x: +between(s, [0.08, 0.92]).toFixed(3), z: +roll(s).toFixed(3), at: t });
        say(s, t, 'washedUp', { x: kind.label.toLowerCase() });
      }
    },
  },

  bloom: {
    hours: () => B.bloomHours,
    can: () => true,
    hour(s) {
      s.murk = Math.max(s.murk, Math.min(B.bloomMurkCap, s.murk + B.bloomMurkPerHour));
      for (const c of aliveIn(s)) if (dietOf(c.genes) === 'grazer') c.hunger = clamp(c.hunger - B.bloomGrazing);
    },
    help(s, e, t) {
      s.murk = clamp(s.murk - B.bloomScrub, 0, B.murkMax);
      if (e.done < e.need) return 'You scrubbed a patch. The patch next to it is laughing.';
      s.murk = Math.min(s.murk, 8);
      for (const c of aliveIn(s)) c.health = clamp(c.health + B.bloomBonusHealth);
      say(s, t, 'bloomCleared', { x: helperNames(s, e) });
      s.event = null;
      return 'That was the last of it. The fish can see again and regret it.';
    },
    end(s, e, t) { say(s, t, 'bloomFaded'); },
  },

  egg: {
    hours: () => B.eggHours,
    can: (s) => s.creatures.filter((c) => c.owner === EVERYONE).length < B.maxEveryones && s.creatures.length < B.maxCreatures,
    setup: (s, e) => { e.x = +between(s, [0.3, 0.7]).toFixed(3); e.care = { sit: 0, sing: 0, shake: 0 }; },
    choices: ['sit', 'sing', 'shake'],
    help(s, e, t, choice) {
      e.care[choice]++;
      if (e.done < e.need) return { sit: 'You sat on it. It’s warmer, and so are you.', sing: 'You sang to it. It moved slightly away.', shake: 'You shook it. Something in there shook back.' }[choice];
      const c = hatch(s, e, t);
      s.event = null;
      return { message: `It hatched. It’s called ${c.name}, and it’s everyone’s problem.`, creature: c.id };
    },
    end(s, e, t) {
      if (s.decor.filter((d) => d.owner === EVERYONE).length < 3) s.decor.push({ id: newId(s, 'd'), kind: 'stone', owner: EVERYONE, x: e.x, z: 0.4, at: t });
      say(s, t, 'eggCold');
    },
  },
};

// How it was treated decides what it eats, and so what it is.
function hatch(s, e, t) {
  const top = Math.max(...Object.values(e.care)), way = pick(s, Object.keys(e.care).filter((k) => e.care[k] === top));
  const genes = randomGenes(() => roll(s), { sit: 'grazer', sing: 'omnivore', shake: 'hunter' }[way]);
  const used = new Set(s.creatures.map((c) => c.name)), free = EGG_NAMES.filter((n) => !used.has(n));
  const c = {
    id: newId(s, 'c'), owner: EVERYONE, name: pick(s, free.length ? free : EGG_NAMES), genes, trait: traitFor(s), parents: null,
    plaque: `Found as an egg. Raised by ${helperNames(s, e)}, ${{ sit: 'mostly by sitting on it', sing: 'with singing', shake: 'by shaking it' }[way]}. It turned out to be ${article(bodyOf(genes).noun)} ${bodyOf(genes).noun}.`.slice(0, 200),
    status: 'alive', bornAt: t, size: 0.62, hunger: B.startHunger, health: 100, stress: 0,
    metabolism: 1, lifespan: +between(s, B.lifespanDays).toFixed(2), meals: [],
  };
  s.creatures.push(c); s.totals.released++;
  note(s, c, t);
  say(s, t, { sit: 'hatchSit', sing: 'hatchSing', shake: 'hatchShake' }[way], { c, x: helperNames(s, e) });
  return c;
}

/** Turns needed, for the people who are actually around. */
function needFor(s, t) {
  const recent = Object.values(s.players).filter((p) => t - p.activeAt < B.eventActiveDays * DAY).length;
  return Math.round(clamp(B.eventNeedBase + B.eventNeedPerPlayer * recent, 2, B.eventNeedMax));
}

export function startEvent(s, kind, t) {
  const e = { id: newId(s, 'e'), kind, at: t, endsAt: t + EVENTS[kind].hours() * HOUR, need: needFor(s, t), done: 0, helpers: {} };
  EVENTS[kind].setup?.(s, e);
  s.event = e; s.lastEventKind = kind;
  for (const p of Object.values(s.players)) p.firsts.group ??= t;
  say(s, t, `${kind}Starts`);
}

/** Hourly: run the current event, or perhaps begin one. */
export function happenings(s, t, tools) {
  const e = s.event;
  if (e) {
    // Never up, and never all the way: the last turn is always somebody's.
    if (e.done < e.need) e.need = Math.max(e.done + 1, Math.min(e.need, needFor(s, t)));
    EVENTS[e.kind].hour?.(s, e, t);
    if (t >= e.endsAt) { s.event = null; s.lastEventAt = t; EVENTS[e.kind].end(s, e, t, tools); }
    return;
  }
  // Nothing new begins in an abandoned reef. Neglect is enough of an event.
  if (!watched(s, t, B.eventNeedsVisitWithinHours * HOUR) || s.creatures.length < 3 || t - s.lastEventAt < B.eventGapHours * HOUR || roll(s) > B.eventChance) return;
  const kinds = Object.keys(EVENTS).filter((k) => k !== s.lastEventKind && EVENTS[k].can(s));
  if (kinds.length) startEvent(s, pick(s, kinds), t);
}

export function helpWith(s, player, t, choice) {
  const e = s.event;
  e.done++;
  e.helpers[player.id] = (e.helpers[player.id] ?? 0) + 1;
  say(s, t, e.kind === 'egg' ? { sit: 'helpSit', sing: 'helpSing', shake: 'helpShake' }[choice] : `${e.kind}Help`, { player, actor: player.id });
  const out = EVENTS[e.kind].help(s, e, t, choice);
  if (!s.event) s.lastEventAt = t;
  return typeof out === 'string' ? { message: out } : out;
}
