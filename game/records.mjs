// The record book. Held by creatures, living or not, and only ever taken by beating the holder.
import { BALANCE as B } from './balance.mjs';
import { say, fullName } from './log.mjs';
import { HOUR, DAY } from './util.mjs';

// `from` is the least it takes to get in the book at all.
export const RECORDS = {
  oldest: { from: 7 * DAY, of: (c, t) => t - c.bornAt, title: 'oldest resident' },
  biggest: { from: 1.05, of: (c) => +c.size.toFixed(2), title: 'largest resident' },
  hungriest: { from: 2, of: (c) => c.kills ?? 0, title: 'most prolific eater of neighbors' },
  family: { from: 2, of: (c) => c.babies ?? 0, title: 'most frequent parent' },
  wanderer: { from: 24 * HOUR, of: (c) => c.longestAway ?? 0, title: 'most accomplished truant' },
};

/** Hourly. */
export function records(s, t) {
  for (const [key, r] of Object.entries(RECORDS)) {
    for (const c of s.creatures) {
      if (c.status !== 'alive') continue;
      const value = r.of(c, t), held = s.records[key];
      if (value < r.from || (held && value <= held.value)) continue;
      const taken = held && held.id !== c.id;
      s.records[key] = { id: c.id, value, at: taken || !held ? t : held.at, text: fullName(s, c), genes: c.genes };
      if (taken && t - (s.lastRecordAt ?? -Infinity) > B.recordGapHours * HOUR) { s.lastRecordAt = t; say(s, t, 'record', { c, x: r.title }); }
    }
  }
}
