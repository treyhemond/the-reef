// Every few days one of a player's animals does something, and they have to decide. Answering is free.
// Leave it and the animal decides for itself. Mild on purpose: nothing here can kill anyone.
import { BALANCE as B } from './balance.mjs';
import { say, fullName, ownerName } from './log.mjs';
import { befriend } from './bonds.mjs';
import { contribute } from './chapters.mjs';
import { nestOf } from './breeding.mjs';
import { HOUR, GameError, clamp, roll, between, pick } from './util.mjs';
import { DECOR, EXTRA_DECOR, dietOf, article } from '../public/js/shared/parts.js';
import { PRIZES } from '../public/js/shared/finds.js';

const living = (s) => s.creatures.filter((c) => c.status === 'alive');
const others = (s, c) => living(s).filter((o) => o !== c);
const single = (s, c) => !s.creatures.some((o) => o.id === c.friend);
const move = (c, key, change) => { c[key] = clamp(c[key] + change, key === 'health' ? Math.min(c.health, 10) : 0); };
const itemName = (s, d) => `${d.owner === 'all' ? 'the' : `${ownerName(s, d)}’s`} ${[...DECOR, ...PRIZES, ...EXTRA_DECOR].find((k) => k.id === d.kind).label.toLowerCase()}`;

/** A present for the whole reef, if there's room for one. */
export function gift(s, t) {
  if (s.decor.filter((d) => d.owner === 'all').length >= 3) return false;
  const kind = pick(s, DECOR);
  s.decor.push({ id: `d${(s.nextId++).toString(36)}`, kind: kind.id, owner: 'all', x: +between(s, [0.08, 0.92]).toFixed(3), z: +roll(s).toFixed(3), at: t });
  return kind.label.toLowerCase();
}

// trait - only happens to animals like that.  other(s, c) - who else is involved; nobody suitable, no dilemma.
// Each choice does something, says which log line to use, and may leave a mark on the animal's record.
// {n} it, {d} the other one, {x} a thing.
export const DILEMMAS = {
  thief: { trait: 'thief', thing: (s) => (s.decor.length ? pick(s, s.decor) : null), title: 'A theft',
    ask: '{n} has been stealing. You’ve found {x} behind its rock, with a spoon and somebody’s sunglasses.',
    choices: {
      cover: { label: 'Cover for it', hint: 'It relaxes. The evidence moves.', do(s, c, { item }) { item.x = +between(s, [0.06, 0.94]).toFixed(3); move(c, 'stress', -30); return ['dilThiefCover', 'Stole {x}. Never charged']; } },
      tell: { label: 'Turn it in', hint: 'It’ll be rattled. Everyone else will feel better.', do(s, c) { move(c, 'stress', 25); for (const o of others(s, c)) move(o, 'stress', -12); return ['dilThiefTell', 'Did time for stealing {x}']; } },
    } },
  greedy: { trait: 'greedy', title: 'The food tin',
    ask: '{n} has worked out how the food tin opens. It hasn’t told anyone but you, with its mouth full.',
    choices: {
      let: { label: 'Look away', hint: 'It gets full, bigger, and messy.', do(s, c) { c.hunger = 0; c.size = Math.min(B.maxSize, c.size + 0.05); s.murk = Math.min(Math.max(s.murk, 50), s.murk + 5); return ['dilGreedyLet', 'Ate an entire tin']; } },
      share: { label: 'Make it share', hint: 'A snack for everyone but {n}.', do(s, c) { for (const o of others(s, c)) move(o, 'hunger', -14); move(c, 'stress', 10); return ['dilGreedyShare', 'Shared once, under supervision']; } },
    } },
  escape: { trait: 'escape', title: 'A gap in the rocks', can: (s) => living(s).length >= 3,
    ask: '{n} has found a gap in the rocks. It has been measuring itself against it.',
    choices: {
      go: { label: 'Let it go', hint: 'Gone a day or so. It’ll be back, and it might bring something.', do(s, c, { t }) { Object.assign(c, { status: 'missing', missingSince: t, backAt: t + between(s, B.askAway) * HOUR, returns: true, souvenir: true }); return ['dilEscapeGo', 'Went on a trip, with permission']; } },
      block: { label: 'Block the gap', hint: 'It stays, and sulks.', do(s, c) { move(c, 'stress', 20); return ['dilEscapeBlock', 'Was stopped at the border']; } },
    } },
  clingy: { trait: 'clingy', title: 'An admirer', other: (s, c) => (single(s, c) ? others(s, c).filter((o) => single(s, o)) : []),
    ask: '{n} has been following {d} around for two days. {d} has started using the back way.',
    choices: {
      push: { label: 'Encourage it', hint: 'They could be friends. It could also go badly.', do(s, c, { d, t }) { if (roll(s) < 0.7) { befriend(s, c, d, t); return ['dilClingyYes', 'Made friends with {d} by not giving up']; } d.grudge = { id: c.id, at: t }; move(c, 'stress', 15); return ['dilClingyNo', 'Was asked by {d} to stop']; } },
      space: { label: 'Tell it to give them space', hint: '{n} takes it hard. {d} doesn’t.', do(s, c, { d }) { move(c, 'stress', 12); move(d, 'stress', -25); return ['dilClingySpace', 'Learned about personal space']; } },
    } },
  grumpy: { trait: 'grumpy', title: 'The spot', other: (s, c) => others(s, c).filter((o) => o.id !== c.friend),
    ask: '{n} says {d} is in its spot. There are no spots. It wants to know whose side you’re on.',
    choices: {
      side: { label: 'Take its side', hint: '{n} is delighted, and now has a grudge.', do(s, c, { d, t }) { c.grudge = { id: d.id, at: t }; move(c, 'stress', -30); move(d, 'stress', 12); return ['dilGrumpySide', 'Won a spot from {d}']; } },
      peace: { label: 'Make them talk', hint: 'Might clear the air. Might not.', do(s, c, { d, t }) { if (c.grudge?.id === d.id) delete c.grudge; if (single(s, c) && single(s, d) && roll(s) < 0.5) { befriend(s, c, d, t); return ['dilGrumpyFriends', 'Made up with {d}, against its will']; } move(c, 'stress', 8); return ['dilGrumpyTalk', 'Agreed to disagree with {d}']; } },
    } },
  dramatic: { trait: 'dramatic', title: 'A medical event',
    ask: '{n} is lying on its side, sighing. It ate an hour ago. It would like you to know it’s fine.',
    choices: {
      fuss: { label: 'Make a fuss', hint: 'It recovers completely. It’ll remember that this works.', do(s, c) { c.stress = 0; move(c, 'health', 25); move(c, 'hunger', -15); return ['dilDramaFuss', 'Survived a medical event']; } },
      ignore: { label: 'Ignore it', hint: 'It gets over it, or it doesn’t.', do(s, c) { if (roll(s) < 0.5) { move(c, 'stress', -25); return ['dilDramaBored', 'Got better when nobody was looking']; } move(c, 'stress', 25); return ['dilDramaSulk', 'Was ignored. Has it in writing']; } },
    } },
  brave: { trait: 'brave', title: 'A confrontation', other: (s, c) => others(s, c).filter((o) => dietOf(o.genes) === 'hunter' && o.id !== c.friend),
    ask: '{n} wants a word with {d}. {d} eats things like {n}. {n} has been told this.',
    choices: {
      fight: { label: 'Let it', hint: 'It could earn some respect, or lose some skin.', do(s, c, { d }) { if (roll(s) < 0.6) { move(d, 'stress', 30); c.stress = 0; c.size = Math.min(B.maxSize, c.size + 0.03); return ['dilBraveWin', 'Stood up to {d}']; } move(c, 'health', -25); move(c, 'stress', 20); return ['dilBraveLose', 'Had a word with {d}. Lost']; } },
      hold: { label: 'Hold it back', hint: 'Safe, and furious.', do(s, c) { move(c, 'stress', 12); return ['dilBraveHold', 'Was held back, luckily for {d}']; } },
    } },
  gentle: { trait: 'gentle', title: 'A packed lunch', other: (s, c) => others(s, c).sort((a, b) => b.hunger - a.hunger || (a.id < b.id ? -1 : 1)).slice(0, 1),
    ask: '{n} has saved its lunch for {d}. {n} hasn’t eaten either.',
    choices: {
      give: { label: 'Let it', hint: '{d} eats. {n} doesn’t. They may get along.', do(s, c, { d, t }) { move(d, 'hunger', -40); c.hunger = Math.max(c.hunger, Math.min(80, c.hunger + 18)); if (single(s, c) && single(s, d) && roll(s) < 0.5) befriend(s, c, d, t); return ['dilGentleGive', 'Gave its lunch to {d}']; } },
      eat: { label: 'Make it eat', hint: '{n} is fed, and guilty.', do(s, c) { move(c, 'hunger', -25); move(c, 'stress', 8); return ['dilGentleEat', 'Ate its own lunch, under protest']; } },
    } },
  hook: { title: 'A free shrimp',
    ask: '{n} has found a shrimp. It’s free, it’s fresh, and it’s on a string.',
    choices: {
      bite: { label: 'Let it have it', hint: 'Probably a free meal. Possibly a lesson.', do(s, c) { if (roll(s) < 0.65) { move(c, 'hunger', -40); return ['dilHookYes', 'Beat a fisherman']; } move(c, 'health', -25); move(c, 'stress', 20); return ['dilHookNo', 'Has met a fisherman']; } },
      pull: { label: 'Pull it away', hint: 'Safe, and a little hungrier.', do(s, c) { c.hunger = Math.max(c.hunger, Math.min(80, c.hunger + 6)); return ['dilHookPull', 'Was talked out of a shrimp']; } },
    } },
  film: { title: 'A film crew', can: (s, c) => !c.famous,
    ask: 'A nature program wants {n} for an episode about mud. They say it has “presence.”',
    choices: {
      sign: { label: 'Sign the form', hint: 'Fame. It’s tiring, and it’s forever.', do(s, c) { c.famous = true; move(c, 'stress', 18); return ['dilFilmYes', 'Was on television, briefly']; } },
      no: { label: 'No cameras', hint: 'A quiet life.', do(s, c) { move(c, 'stress', -20); return ['dilFilmNo', 'Turned down television']; } },
    } },
  snowbird: { title: 'A hat from Ohio', can: (s, c, t) => !(c.hatUntil > t),
    ask: 'A sun hat has sunk and landed on {n}. The owner is on the dock, looking down. {n} is looking at itself.',
    choices: {
      keep: { label: 'Finders keepers', hint: 'Three days of hat. It loves it.', do(s, c, { t }) { c.hatUntil = t + B.hatHours * HOUR; move(c, 'stress', -30); return ['dilHatKeep', 'Acquired a hat honestly, more or less']; } },
      back: { label: 'Send it back up', hint: 'There may be a reward.', do(s, c, { t }) { const x = roll(s) < 0.6 && gift(s, t); return x ? ['dilHatGift', 'Returned a hat for a reward', `${article(x)} ${x}`] : ['dilHatBack', 'Returned a hat for nothing']; } },
    } },
};

const fill = (text, v) => text.replace(/\{(n|d|x)\}/g, (m, k) => v[k] ?? m);
/** The people and things in it, or null if somebody has left. */
function cast(s, ask) {
  const find = (id) => s.creatures.find((c) => c.id === id && c.status === 'alive');
  const c = find(ask.c), d = ask.d && find(ask.d), item = ask.item && s.decor.find((o) => o.id === ask.item);
  return !c || (ask.d && !d) || (ask.item && !item) ? null : { c, d, item };
}
const words = (s, { c, d, item }) => ({ n: c.name, d: d && fullName(s, d), x: item && itemName(s, item) });

export function pose(s, player, t, only) {
  const mine = living(s).filter((c) => c.owner === player.id && !c.unnamed && !nestOf(s, c.id) && t - c.bornAt >= B.askMinAgeHours * HOUR);
  const found = [];
  for (const c of mine) for (const [kind, q] of Object.entries(DILEMMAS)) {
    if ((only && only !== kind) || (q.trait && q.trait !== c.trait && !only) || (!only && player.asked?.includes(kind)) || (q.can && !q.can(s, c, t)) || (q.thing && !s.decor.length)) continue;
    const who = q.other?.(s, c); if (who && !who.length) continue;
    found.push({ kind, c, who }); if (q.trait) found.push({ kind, c, who }); // its own nature comes up more
  }
  if (!found.length) return false;
  const { kind, c, who } = pick(s, found), d = who && pick(s, who), item = DILEMMAS[kind].thing?.(s);
  player.ask = { id: `q${(s.nextId++).toString(36)}`, kind, c: c.id, ...(d ? { d: d.id } : {}), ...(item ? { item: item.id } : {}), at: t, endsAt: t + B.askHours * HOUR };
  player.askedAt = t;
  player.asked = [...(player.asked ?? []), kind].slice(-B.askNoRepeat);
  return true;
}

function settle(s, player, t, choice) {
  const { ask } = player, who = cast(s, ask), v = words(s, who);
  player.ask = null;
  const [kind, mark, x] = DILEMMAS[ask.kind].choices[choice].do(s, who.c, { d: who.d, item: who.item, t });
  who.c.deeds = [...(who.c.deeds ?? []), fill(mark, v)].slice(-B.deedsKept);
  return { kind, vars: { c: who.c, d: who.d, player, x: x ?? v.x } };
}

/** Hourly. */
export function dilemmas(s, t) {
  for (const p of Object.values(s.players)) {
    if (p.ask && !cast(s, p.ask)) p.ask = null; // it sorted itself out, one way or another
    if (p.ask) {
      if (t < p.ask.endsAt) continue;
      const { c } = cast(s, p.ask); say(s, t, 'dilLeft', { c, player: p });
      const { kind, vars } = settle(s, p, t, pick(s, Object.keys(DILEMMAS[p.ask.kind].choices)));
      say(s, t, kind, vars);
    } else if (t - p.activeAt < B.askActiveDays * 24 * HOUR && t - (p.askedAt ?? p.joinedAt) >= (p.askedAt ? B.askGapHours : B.askFirstHours) * HOUR && roll(s) < B.askChance) pose(s, p, t);
  }
}

export function answer(s, player, now, input) {
  const id = String(input.id ?? '');
  if (player.answered?.id === id) return { ...player.answered.result, repeat: true };
  if (!player.ask || player.ask.id !== id || !cast(s, player.ask)) throw new GameError('over', 'It’s been settled without you. Check the log.', 409);
  const { kind: about } = player.ask, choice = String(input.choice ?? '');
  if (!Object.hasOwn(DILEMMAS[about].choices, choice)) throw new GameError('bad-kind', 'That isn’t one of the choices. They were quite clear.');
  const { kind, vars } = settle(s, player, now, choice);
  say(s, now, kind, { ...vars, actor: player.id });
  const result = { creature: vars.c.id, message: s.log.at(-1).text, story: contribute(s, player, now, 'answer') };
  player.answered = { id, result };
  return result;
}

export function askView(s, player) {
  const { ask } = player, who = ask && cast(s, ask); if (!who) return null;
  const q = DILEMMAS[ask.kind], v = words(s, who);
  return { id: ask.id, title: q.title, c: ask.c, d: ask.d ?? null, endsAt: ask.endsAt, text: fill(q.ask, v), choices: Object.entries(q.choices).map(([key, o]) => ({ id: key, label: o.label, hint: fill(o.hint, v) })) };
}
