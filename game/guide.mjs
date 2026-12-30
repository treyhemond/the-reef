// The field guide: every animal that has lived here, giant that has passed through and thing
// dug out of the sand, with the name of whoever got there first. Shared by everyone, never undone.
import { BALANCE as B } from './balance.mjs';
import { say } from './log.mjs';
import { HOUR, DAY, GameError, roll, pick, dayKey, hash01, watched } from './util.mjs';
import { cleanText, article } from '../public/js/shared/parts.js';
import { STAGES } from '../public/js/shared/story.js';
import { VISITORS, SHELLS, PRIZES, BOTTLE_MAX, unlocked } from '../public/js/shared/finds.js';

export const isUnlocked = (s, prize) => unlocked(prize, Object.keys(s.guide).length, Object.keys(s.shells).length);
function prizes(s, t, before) {
  for (const p of PRIZES) if (!before.includes(p) && isUnlocked(s, p)) say(s, t, 'prize', { x: `${article(p.label)} ${p.label.toLowerCase()}` });
}
const open = (s) => PRIZES.filter((p) => isUnlocked(s, p));

/** Call for every new resident, however it got here. True if it's the first of its kind. */
export function note(s, c, t) {
  const page = s.guide[c.genes.species];
  if (page) { page.n++; return false; }
  const had = open(s);
  s.guide[c.genes.species] = { at: t, by: c.owner, id: c.id, name: c.name, n: 1 };
  prizes(s, t, had);
  return true;
}
/** For reefs that existed before the guide did. */
export function backfill(s) {
  for (const c of [...s.creatures, ...s.graves].sort((a, b) => a.bornAt - b.bornAt)) {
    const page = s.guide[c.genes.species];
    if (page) page.n++; else s.guide[c.genes.species] = { at: c.bornAt, by: c.owner, id: c.id, name: c.name, n: 1 };
  }
}

// ---- Beachcombing: a few things in the sand each day, different for everyone, free ----
export function shellsFor(s, player, now) {
  const date = dayKey(now), found = player.day?.date === date ? player.day.shells ?? [] : [];
  return Array.from({ length: B.shellsPerDay }, (_, i) => {
    const id = `${date}.${i}`, h = (k) => hash01(`${s.born}${player.id}${id}${k}`);
    return { id, x: +(0.05 + (i + 0.1 + h('x') * 0.8) / B.shellsPerDay * 0.9).toFixed(3), z: +(0.5 + h('z') * 0.45).toFixed(3) };
  }).filter((x) => !found.includes(x.id));
}
function kindOf(s, player, id) {
  const { find } = player.firsts;
  if (find?.id === id) return SHELLS.find((x) => x.id === find.kind);
  // The first thing anyone ever digs up is something the reef hasn't got, while there's something left.
  const unseen = player.shells ? [] : SHELLS.filter((x) => !s.shells[x.id]), from = unseen.length ? unseen : SHELLS;
  let at = hash01(`${s.born}${player.id}${id}kind`) * from.reduce((n, x) => n + x.odds, 0);
  return from.find((x) => (at -= x.odds) < 0) ?? from[0];
}
export function dig(s, player, day, now, input) {
  const id = String(input.id ?? ''), kind = kindOf(s, player, id);
  if (day.shells.includes(id)) return { shell: kind.id, repeat: true, message: `${kind.label}. ${kind.fact}` };
  if (!shellsFor(s, player, now).some((x) => x.id === id)) throw new GameError('tide', 'The tide got there first. There are new ones out.', 409);
  day.shells.push(id);
  if (!player.shells) player.firsts.find = { id, kind: kind.id };
  player.shells ??= {}; player.shells[kind.id] = (player.shells[kind.id] ?? 0) + 1;
  const page = s.shells[kind.id], had = open(s);
  if (page) page.n++;
  else {
    s.shells[kind.id] = { at: now, by: player.id, n: 1 };
    say(s, now, 'shell', { player, x: kind.a, actor: player.id });
    prizes(s, now, had);
  }
  return { shell: kind.id, first: !page, message: `${kind.label}. ${page ? kind.fact : 'The reef’s first. It’s in the field guide, under your name.'}` };
}

// ---- Messages in bottles ----
export function cork(s, player, day, now, input) {
  if (input.remove) {
    const mine = s.bottles.find((b) => b.id === input.remove);
    if (mine && mine.by !== player.id) throw new GameError('not-yours', 'That isn’t yours to take back.');
    s.bottles = s.bottles.filter((b) => b !== mine);
    return { message: 'Fished out. Nobody saw. Somebody may have seen.' };
  }
  const actId = String(input.actId ?? ''), done = 'It’s in the water. Somebody will find it, or a turtle will.';
  if (actId && s.bottles.some((b) => b.by === player.id && b.actId === actId)) return { repeat: true, message: done };
  const text = cleanText(input.text, BOTTLE_MAX);
  if (!text) throw new GameError('empty', 'An empty bottle is just litter.');
  if (day.bottle >= B.bottlesPerDay) throw new GameError('bottle-limit', 'One bottle a day. It’s a message, not a cruise.');
  day.bottle++;
  const id = `b${(s.nextId++).toString(36)}`;
  s.bottles.push({ id, by: player.id, at: now, text, actId: actId.slice(0, 64), x: +(0.12 + hash01(`${s.born}${id}`) * 0.76).toFixed(3) });
  if (s.bottles.length > B.maxBottles) s.bottles.shift();
  say(s, now, 'bottle', { player, actor: player.id });
  return { message: done };
}

// ---- Giants passing through ----
const month = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric' });
export function arrive(s, kind, t) {
  s.visitor = { id: `v${(s.nextId++).toString(36)}`, kind, at: t, endsAt: t + B.visitorHours * HOUR, seen: [] };
  s.lastVisitorKind = kind;
  say(s, t, 'visitor', { x: VISITORS.find((v) => v.id === kind).noun });
}
/** Hourly: bottles wash away, and now and then something enormous turns up. */
export function tides(s, t) {
  if (s.bottles.length) s.bottles = s.bottles.filter((b) => t - b.at < B.bottleDays * DAY);
  if (s.visitor) { if (t >= s.visitor.endsAt) { s.visitor = null; s.lastVisitorAt = t; } return; }
  if (t - s.lastVisitorAt < B.visitorGapHours * HOUR || !watched(s, t, B.eventNeedsVisitWithinHours * HOUR) || roll(s) > B.visitorChance * ((s.landmarks.turtles ?? 0) >= STAGES ? B.perks.visitors : 1)) return;
  const m = Number(month.format(t)), around = VISITORS.filter((v) => v.months.includes(m) && v.id !== s.lastVisitorKind);
  const unseen = around.filter((v) => !s.sightings[v.id]);
  arrive(s, pick(s, unseen.length ? unseen : around).id, t);
}
/** Whoever has the reef open while it's here saw it. True if that's news. */
export function sight(s, player, t) {
  const v = s.visitor; if (!v || v.seen.includes(player.id)) return false;
  if (!v.seen.length) {
    const page = s.sightings[v.kind];
    if (page) page.n++; else s.sightings[v.kind] = { at: t, by: player.id, n: 1 };
    const noun = VISITORS.find((x) => x.id === v.kind).noun;
    say(s, t, 'sighted', { player, x: `${article(noun)} ${noun}`, actor: player.id });
  }
  v.seen.push(player.id);
  return true;
}

export const guideView = (s) => {
  const pages = (book) => Object.fromEntries(Object.entries(book).map(([k, { at, by, n, name }]) => [k, { at, by, n, ...(name ? { name } : {}) }]));
  return { animals: pages(s.guide), visitors: pages(s.sightings), shells: pages(s.shells) };
};
