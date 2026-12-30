// What players may do. Everything here runs on the server; the browser only asks.
import { BALANCE as B } from './balance.mjs';
import { say, fullName } from './log.mjs';
import { alive, newId, inGrace, goMissing, canGoMissing } from './sim.mjs';
import { EVENTS, helpWith } from './events.mjs';
import { nestOf, notInTheMood } from './breeding.mjs';
import { byId } from './bonds.mjs';
import { traitFor } from './traits.mjs';
import { contribute, story, storyView } from './chapters.mjs';
import { answer, askView } from './dilemmas.mjs';
import { traitOf } from '../public/js/shared/story.js';
import { note, isUnlocked, shellsFor, dig, cork, guideView } from './guide.mjs';
import { HOUR, DAY, GameError, clamp, roll, between, pick, dayKey, nextMidnight, countWord } from './util.mjs';
import {
  LIMITS, PLANTS, DECOR, MISCHIEF, validGenes, cleanText, bodyOf, article,
} from '../public/js/shared/parts.js';
import { PRIZES } from '../public/js/shared/finds.js';

export const nameKey = (name) => name.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');

export function today(player, now) {
  const date = dayKey(now);
  if (player.day?.date !== date) player.day = { date, used: 0, release: 0, mischief: 0, breed: 0, help: 0 };
  player.day.breed ??= 0; player.day.help ??= 0; player.day.bottle ??= 0; player.day.shells ??= [];
  return player.day;
}

export function addPlayer(s, now, { name, pin }) {
  if (Object.keys(s.players).length >= B.maxPlayers) throw new GameError('full', 'The reef has all the keepers it can take.', 409);
  const id = newId(s, 'p');
  const player = {
    id, name, key: nameKey(name), pin, epoch: 1, joinedAt: now, activeAt: now, seen: s.seq, goneFrom: s.seq, acts: [], firsts: {},
  };
  s.players[id] = player;
  say(s, now, 'joined', { player, actor: id });
  player.seen = player.goneFrom = s.seq;
  return player;
}

// Creatures you have, plus any on the way.
const holding = (s, player) => s.creatures.filter((c) => c.owner === player.id).length + s.nests.filter((n) => n.by === player.id).length;
const releaseLimit = (player, now) => (dayKey(player.joinedAt) === dayKey(now) ? B.firstDayReleases : B.releasesPerDay);
const spot = (v) => (Number.isFinite(v) ? clamp(v, 0.02, 0.98) : 0.5);

const ACTIONS = {
  release(s, player, now, input) {
    const day = today(player, now);
    if (day.release >= releaseLimit(player, now)) throw new GameError('release-limit', 'No more new creatures today. The reef needs time to be disappointed.');
    const mine = holding(s, player);
    if (mine >= B.maxCreaturesPerPlayer) throw new GameError('too-many', `You already have ${mine} in there. Wait for an opening. There will be one.`);
    if (s.creatures.length >= B.maxCreatures) throw new GameError('reef-full', 'The reef is at capacity. Nature is working on it.');
    const genes = validGenes(input.genes);
    if (!genes) throw new GameError('bad-genes', 'That isn’t an animal we can legally keep.');
    const name = cleanText(input.name, LIMITS.creatureName);
    if (!name) throw new GameError('no-name', 'It needs a name. Otherwise what will the obituary say?');
    const c = {
      id: newId(s, 'c'), owner: player.id, name, plaque: cleanText(input.plaque, LIMITS.plaque), genes, trait: traitFor(s),
      parents: null,
      status: 'alive', bornAt: now, size: B.startSize, hunger: B.startHunger, health: 100, stress: 0,
      metabolism: +between(s, [0.8, 1.25]).toFixed(3), lifespan: +between(s, B.lifespanDays).toFixed(2), meals: [],
    };
    s.creatures.push(c);
    s.totals.released++;
    day.release++;
    say(s, now, 'release', { c, player, x: bodyOf(genes).noun, actor: player.id });
    const first = note(s, c, now);
    return { creature: c.id, message: `${name} is in the water. ${first ? `The reef’s first ${bodyOf(genes).noun}. It’s in the field guide.` : 'Good luck to it.'} It seems ${traitOf(c.trait).label.toLowerCase()}.` };
  },

  feed(s, player, now) {
    let portions = B.feedPortions;
    const shunned = (c) => (c.shunnedUntil > now ? 1 : 0);
    const queue = alive(s).filter((c) => c.hunger >= B.refusesBelow)
      .sort((a, b) => shunned(a) - shunned(b) || b.hunger - a.hunger || (a.id < b.id ? -1 : 1));
    const fed = [];
    for (const c of queue) {
      if (!portions) break;
      portions--;
      c.hunger = clamp(c.hunger - B.feedPerPortion);
      fed.push(c.id);
    }
    if (s.murk < B.murkFromFeedCap) s.murk = Math.min(B.murkFromFeedCap, s.murk + Math.min(B.murkPerFeedMax, portions * B.murkPerLeftover));
    const n = fed.length;
    if (n) say(s, now, 'feed', { player, x: countWord(n), actor: player.id });
    else say(s, now, 'feedNobody', { player, actor: player.id });
    return { fed, message: n ? `${countWord(n)} ate. ${n < queue.length ? 'The rest watched.' : 'You’re welcome, apparently.'}` : 'Nobody was hungry. It’s just soup now.' };
  },

  plant(s, player, now, input) {
    const kind = PLANTS.find((p) => p.id === input.kind);
    if (!kind) throw new GameError('bad-kind', 'We don’t stock that plant.');
    if (s.plants.length >= B.maxPlants) throw new GameError('no-room', 'No room. It’s a reef, not a salad.');
    if (s.plants.filter((p) => p.owner === player.id).length >= B.maxPlantsPerPlayer) throw new GameError('no-room', `You have ${B.maxPlantsPerPlayer} plants in already. Let someone else garden.`);
    const p = { id: newId(s, 'g'), kind: kind.id, owner: player.id, x: spot(input.x), z: +roll(s).toFixed(3), at: now, diesAt: now + between(s, B.plantDays) * DAY };
    s.plants.push(p);
    say(s, now, 'plant', { player, x: kind.some, actor: player.id });
    return { placed: p.id, message: `${kind.label} planted. It’s already doing more than the fish.` };
  },

  decorate(s, player, now, input) {
    const kind = [...DECOR, ...PRIZES].find((d) => d.id === input.kind);
    if (!kind) throw new GameError('bad-kind', 'We don’t stock that.');
    if (PRIZES.includes(kind) && !isUnlocked(s, kind)) throw new GameError('locked', 'Not yet. The field guide has gaps in it.');
    const mine = s.decor.filter((d) => d.owner === player.id);
    const swap = mine.length >= B.maxDecorPerPlayer;
    if (swap) s.decor = s.decor.filter((d) => d !== mine[0]);
    const d = { id: newId(s, 'd'), kind: kind.id, owner: player.id, x: spot(input.x), z: +roll(s).toFixed(3), at: now };
    s.decor.push(d);
    const label = kind.label.toLowerCase();
    say(s, now, swap ? 'decorSwap' : 'decor', { player, x: `${article(label)} ${label}`, actor: player.id });
    return { placed: d.id, message: `${kind.label} installed.${swap ? ' Your oldest item was removed, quietly.' : ''}` };
  },

  breed(s, player, now, input) {
    const day = today(player, now);
    if (day.breed >= B.breedsPerDay) throw new GameError('breed-limit', 'One introduction a day. You’re a keeper, not an app.');
    if (holding(s, player) >= B.maxCreaturesPerPlayer) throw new GameError('too-many', `You have all ${B.maxCreaturesPerPlayer} you’re allowed. No room for a baby.`);
    if (s.creatures.length + s.nests.length >= B.maxCreatures) throw new GameError('reef-full', 'The reef is at capacity. Nature is working on it.');
    const [a, b] = [input.a, input.b].map((id) => s.creatures.find((c) => c.id === id));
    if (!a || !b) throw new GameError('gone', 'One of them isn’t here anymore. Awkward.', 409);
    if (a === b) throw new GameError('bad-request', 'It takes two.');
    if (a.owner !== player.id && b.owner !== player.id) throw new GameError('not-yours', 'At least one of them has to be yours.');
    const why = { missing: 'is missing', taken: 'is already seeing someone', young: 'is too young', resting: 'needs a few days', hungry: 'is too hungry to think about it', unwell: 'isn’t feeling up to it' };
    for (const c of [a, b]) { const no = notInTheMood(s, c, now); if (no) throw new GameError('not-ready', `${c.name} ${why[no]}.`, 409); }
    s.nests.push({ id: newId(s, 'n'), a: a.id, b: b.id, by: player.id, at: now, dueAt: now + between(s, B.nestHours) * HOUR });
    day.breed++;
    say(s, now, 'introduced', { c: a, d: b, player, actor: player.id });
    return { pair: [a.id, b.id], message: `${a.name} and ${b.name} have gone behind the big rock. Check back tomorrow.` };
  },

  help(s, player, now, input) {
    const day = today(player, now);
    if (!s.event || (input.event && s.event.id !== input.event)) throw new GameError('over', 'It’s already over. You can still take credit.', 409);
    if (day.help >= B.helpsPerDay) throw new GameError('help-limit', 'You’ve helped enough today. Leave some for the others.');
    if (s.event.kind === 'storm' && s.event.done >= s.event.need) throw new GameError('enough', 'Everything that can be tied down is tied down.', 409);
    const choices = EVENTS[s.event.kind].choices;
    if (choices && !choices.includes(input.choice)) throw new GameError('bad-kind', 'That isn’t a recognized form of parenting.');
    day.help++;
    return helpWith(s, player, now, input.choice);
  },

  mischief(s, player, now, input) {
    const day = today(player, now);
    if (day.mischief >= B.mischiefPerDay) throw new GameError('mischief-limit', 'One act of mischief a day. Pace yourself.');
    const kind = MISCHIEF.find((m) => m.id === input.kind);
    if (!kind) throw new GameError('bad-kind', 'That isn’t a recognized form of mischief.');
    let c = s.creatures.find((o) => o.id === input.target);
    if (!c) throw new GameError('gone', 'That one isn’t here anymore. You’re off the hook.', 409);
    if (c.status !== 'alive') throw new GameError('gone', 'It’s missing. You’ll have to find it first.', 409);
    if (kind.harmful && inGrace(c, now)) throw new GameError('too-new', `${c.name} only just got here. Give it a day.`);
    if (kind.harmful && now - (c.pickedOnAt ?? -Infinity) < B.mischiefCooldownHours * HOUR) throw new GameError('cooldown', `${c.name} has been through enough today.`);

    day.mischief++;
    const meant = c;
    const own = alive(s).filter((o) => o.owner === player.id && o !== c);
    if (kind.harmful && own.length && roll(s) < B.backfireChance) c = pick(s, own);
    const backfired = c !== meant;
    const push = (key, by) => { c[key] = Math.max(c[key], Math.min(B.mischiefCap, c[key] + by)); };
    if (kind.harmful) c.pickedOnAt = now;

    let line = kind.id;
    if (kind.id === 'glass') {
      push('stress', B.glassStress);
      if (!backfired && roll(s) < B.glassBoltChance && canGoMissing(s)) { goMissing(s, c, now); line = 'glassBolt'; }
    } else if (kind.id === 'lunch') push('hunger', B.lunchHunger);
    else if (kind.id === 'rumour') { push('stress', B.rumourStress); c.shunnedUntil = now + B.rumourHours * HOUR; }
    else if (kind.id === 'hat') c.hatUntil = now + B.hatHours * HOUR;

    if (backfired) say(s, now, 'backfire', { c, d: meant, player, actor: player.id });
    else say(s, now, line, { c, player, actor: player.id });
    return {
      target: c.id, backfired,
      message: backfired ? `You missed, and got ${c.name}. That’s one of yours.`
        : line === 'glassBolt' ? `${c.name} has left. That was a lot.` : `Done. ${c.name} will remember this for up to nine seconds.`,
    };
  },
};

/** Spend one of today's actions. `actId` makes retries harmless: same id, same answer, no second charge. */
export function act(s, player, now, input) {
  const actId = String(input.actId ?? '');
  if (!/^[\w-]{8,64}$/.test(actId)) throw new GameError('bad-request', 'That request was malformed.');
  const done = player.acts.find((a) => a.id === actId);
  if (done) return { ...done.result, repeat: true };
  if (!Object.hasOwn(ACTIONS, input.type)) throw new GameError('bad-request', 'That isn’t a thing you can do here.');
  const day = today(player, now);
  if (day.used >= B.actionsPerDay) throw new GameError('no-actions', 'That’s everything for today. The reef resumes disappointing you at midnight Eastern.');
  const result = { type: input.type, ...ACTIONS[input.type](s, player, now, input) };
  result.story = contribute(s, player, now, input.type);
  day.used++;
  player.activeAt = now;
  player.acts.push({ id: actId, result });
  if (player.acts.length > 12) player.acts.shift();
  return result;
}

/** Free, once, owner only: replace a newborn's placeholder name and write its plaque. */
export function christen(s, player, now, input) {
  const c = s.creatures.find((o) => o.id === input.id && o.owner === player.id);
  if (!c) throw new GameError('gone', 'It isn’t here anymore. Names were the least of it.', 409);
  const name = cleanText(input.name, LIMITS.creatureName);
  if (!name) throw new GameError('no-name', 'It needs a name. Otherwise what will the obituary say?');
  if (!c.unnamed) { if (c.name === name) return { repeat: true, message: `${name} it is.` }; throw new GameError('named', 'It already has a name. It has just learned it.', 409); }
  const old = c.name;
  c.name = name; c.plaque = cleanText(input.plaque, LIMITS.plaque); delete c.unnamed;
  for (const page of Object.values(s.guide)) if (page.id === c.id) page.name = name;
  if (name !== old) say(s, now, 'christened', { c, player, x: old, actor: player.id });
  return { message: `${name} it is.` };
}

/** Free, none of them costs an action: dig something up, send a message, settle a dilemma. */
export const FREE = {
  dig: (s, player, now, input) => { const out = dig(s, player, today(player, now), now, input); if (!out.repeat) out.story = contribute(s, player, now, 'dig'); return out; },
  bottle: (s, player, now, input) => cork(s, player, today(player, now), now, input),
  answer,
};

/** Record a visit and work out what this player missed. */
export function visit(s, player, now) {
  const away = now - player.activeAt;
  const newVisit = away > B.newVisitAfterMinutes * 60000;
  if (newVisit) { player.goneFrom = player.seen; player.awayMs = away; }
  const changed = newVisit || player.seen !== s.seq;
  if (changed) { player.activeAt = now; if (!s.chapter) story(s, now); player.seen = s.seq; } // a new chapter waits for somebody to walk in on it
  const gone = s.log.slice(-B.logKeep).filter((e) => e.seq > player.goneFrom && e.actor !== player.id);
  return { changed, gone, awayMs: player.awayMs ?? 0, visitId: player.goneFrom };
}

const grudgeView = (s, c) => { const d = byId(s, c.grudge?.id); return d ? { id: d.id, name: d.name, over: c.grudge.over ?? null } : null; };
const partner = (s, id) => { const n = nestOf(s, id); return n ? (n.a === id ? n.b : n.a) : null; };

// ---- What the browser gets to see. No PINs, no spoilers about the missing. ----
export function viewFor(s, player, now, { preview = false } = {}) {
  const day = player.day?.date === dayKey(now) ? player.day : { used: 0, release: 0, mischief: 0 };
  const e = s.event;
  const r = Math.round;
  return {
    rev: s.rev, now, preview,
    me: {
      id: player.id, name: player.name, actionsLeft: Math.max(0, B.actionsPerDay - day.used), actionsPerDay: B.actionsPerDay,
      releasesLeft: Math.max(0, releaseLimit(player, now) - day.release), mischiefLeft: Math.max(0, B.mischiefPerDay - day.mischief),
      breedsLeft: Math.max(0, B.breedsPerDay - (day.breed ?? 0)), helpsLeft: Math.max(0, B.helpsPerDay - (day.help ?? 0)),
      creatures: holding(s, player), maxCreatures: B.maxCreaturesPerPlayer,
      ask: askView(s, player), resetAt: nextMidnight(now), shells: shellsFor(s, player, now), shellsHad: player.shells ?? {}, bottlesLeft: Math.max(0, B.bottlesPerDay - (day.bottle ?? 0)),
    },
    story: storyView(s), murk: r(s.murk), openedAt: s.born, totals: s.totals,
    players: Object.values(s.players).map(({ id, name }) => ({ id, name })),
    event: e && { id: e.id, kind: e.kind, at: e.at, endsAt: e.endsAt, need: e.need, done: e.done, x: e.x, helpers: Object.entries(e.helpers).map(([id, n]) => ({ id, n })) },
    creatures: s.creatures.map((c) => ({
      id: c.id, owner: c.owner, name: c.name, plaque: c.plaque, genes: c.genes, status: c.status, bornAt: c.bornAt,
      size: +c.size.toFixed(3), hunger: r(c.hunger), health: Math.ceil(c.health), stress: r(c.stress), elder: !!c.elder, meals: c.meals,
      parents: c.parents?.map((p) => p.text) ?? null, unnamed: !!c.unnamed, noBreed: notInTheMood(s, c, now), seeing: partner(s, c.id),
      friend: byId(s, c.friend)?.id ?? null, grudge: grudgeView(s, c),
      trait: c.trait, deeds: c.deeds ?? [], hat: c.hatUntil > now, shunned: c.shunnedUntil > now,
      offLimits: inGrace(c, now) ? 'new' : now - (c.pickedOnAt ?? -Infinity) < B.mischiefCooldownHours * HOUR ? 'cooldown' : null,
    })),
    plants: s.plants.map(({ id, kind, owner, x, z, at }) => ({ id, kind, owner, x, z, at })),
    decor: s.decor.map(({ id, kind, owner, x, z, at }) => ({ id, kind, owner, x, z, at })),
    graves: s.graves.slice(0, B.graveKeep),
    guide: guideView(s), bottles: s.bottles.map(({ id, by, at, text, x }) => ({ id, by, at, text, x })),
    visitor: s.visitor && { id: s.visitor.id, kind: s.visitor.kind, endsAt: s.visitor.endsAt, seen: s.visitor.seen },
    records: Object.entries(s.records).map(([key, h]) => { const c = byId(s, h.id); return { key, id: h.id, value: h.value, text: c ? fullName(s, c) : h.text, genes: h.genes, here: !!c }; }),
    log: s.log.slice(-120).map(({ seq, t, kind, text, who }) => ({ seq, t, kind, text, who })),
  };
}
