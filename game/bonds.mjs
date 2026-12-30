// Who likes whom. Friendships are mutual, one each. Grudges are one-way, one each, and
// usually earned: eat somebody and their friend will remember it.
import { BALANCE as B } from './balance.mjs';
import { say } from './log.mjs';
import { HOUR, DAY, clamp, roll, pick } from './util.mjs';
import { by as rate, lean } from './traits.mjs';

const around = (s) => s.creatures.filter((c) => c.status === 'alive');
export const byId = (s, id) => (id ? s.creatures.find((c) => c.id === id) : undefined);

/** Called once `c` is out of the reef for good. `by` is whoever ate it, if anyone did. */
export function mourn(s, c, t, by) {
  for (const o of s.creatures) {
    if (o.grudge?.id === c.id) { delete o.grudge; if (o !== by && o.status === 'alive') say(s, t, 'grudgeOver', { c: o, d: c }); }
    if (o.friend !== c.id) continue;
    delete o.friend;
    if (o === by || o.status !== 'alive') continue; // it knows what it did, or hasn't heard
    o.stress = clamp(o.stress + B.griefStress);
    if (by) { o.grudge = { id: by.id, at: t, over: c.name }; say(s, t, 'vow', { c: o, d: by, x: c.name }); }
    else say(s, t, 'grief', { c: o, d: c });
  }
}

export function befriend(s, a, b, t) {
  a.friend = b.id; b.friend = a.id;
  for (const [x, y] of [[a, b], [b, a]]) if (x.grudge?.id === y.id) delete x.grudge;
  say(s, t, 'friends', { c: a, d: b });
}

/** Hourly. */
export function bonds(s, t) {
  const living = around(s);
  for (const c of living) {
    if (byId(s, c.friend)?.status === 'alive') c.stress = clamp(c.stress - B.friendCalm * rate(c, 'friendCalm'));
    if (c.grudge && t - c.grudge.at > B.grudgeDays * DAY) { const d = byId(s, c.grudge.id); delete c.grudge; if (d) say(s, t, 'forgave', { c, d }); }
  }
  if (living.length < 4) return;
  const r = roll(s);
  if (r < B.friendChance) {
    const single = living.filter((c) => !byId(s, c.friend) && t - c.bornAt > B.graceHours * HOUR);
    if (single.length < 2 || (living.length - single.length) / living.length >= B.friendShare) return;
    const a = lean(s, single, 'gentle'); befriend(s, a, pick(s, single.filter((c) => c !== a)), t);
  } else if (r < B.friendChance + B.grudgeChance) {
    const c = lean(s, living, 'grumpy'); if (c.grudge) return;
    const d = pick(s, living.filter((o) => o !== c && o.id !== c.friend)); if (!d) return;
    c.grudge = { id: d.id, at: t }; say(s, t, 'grudge', { c, d });
  } else if (r < B.friendChance + B.grudgeChance + B.spatChance) {
    const c = pick(s, living), d = byId(s, c.grudge?.id); if (d?.status !== 'alive') return;
    c.stress = clamp(c.stress + B.spatStress); d.stress = clamp(d.stress + B.spatStress); say(s, t, 'spat', { c, d });
  }
}
