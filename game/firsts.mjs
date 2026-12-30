// Making sure a new player's first few days have something in them: a find on their first dig (see `dig`
// in guide.mjs), a scare that always ends well, and something to do with everybody else.
// `player.firsts` remembers what they've already had: { find, scare, group }.
import { BALANCE as B } from './balance.mjs';
import { say } from './log.mjs';
import { EVENTS, startEvent } from './events.mjs';
import { nestOf } from './breeding.mjs';
import { HOUR, DAY, between, watched } from './util.mjs';

/** Hourly. */
export function firstWeek(s, t) {
  for (const p of Object.values(s.players)) {
    const here = t - p.joinedAt;
    if (here > B.firstWeekDays * DAY) continue;
    if (!p.firsts.scare && here >= B.firstScareHours * HOUR) scare(s, p, t);
    if (!p.firsts.group && here >= B.firstGroupHours * HOUR) together(s, t);
  }
}

// One of theirs wanders off. Unlike the ordinary kind of missing, this one is certain to come back.
function scare(s, p, t) {
  const living = s.creatures.filter((c) => c.status === 'alive');
  if (living.length < 2 || s.creatures.filter((c) => c.status === 'missing').length >= B.missingMaxAtOnce) return;
  const c = living.find((o) => o.owner === p.id && t - o.bornAt >= B.graceHours * HOUR && !nestOf(s, o.id));
  if (!c) return;
  p.firsts.scare = t;
  say(s, t, 'missing', { c });
  Object.assign(c, { status: 'missing', missingSince: t, backAt: t + between(s, B.firstScareAway) * HOUR, returns: true });
}

// An event, sooner than chance would have brought one. `startEvent` ticks it off for everyone who's here.
function together(s, t) {
  if (s.event || t - s.lastEventAt < B.firstGroupGapHours * HOUR || !watched(s, t, B.firstGroupVisitWithinHours * HOUR)) return;
  const kind = ['egg', 'bloom'].find((k) => k !== s.lastEventKind && EVENTS[k].can(s)); // never a hurricane, that's no way to say hello
  if (kind) startEvent(s, kind, t);
}
