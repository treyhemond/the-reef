// What counts as news. Used by the report on the way in and by the card for the group chat.
export const WEIGHT = { chapterStage: 12, chapterDone: 12, chapterStarts: 9, chapterShort: 9, dilLeft: 5, souvenir: 6, prize: 9, visitor: 8, bottle: 7, shell: 4, sighted: 3, betrayed: 11, revenge: 11, vow: 8, grief: 7, record: 8, friends: 6, grudge: 5, forgave: 4, spat: 3, grudgeOver: 5, eaten: 10, eatenFamily: 10, starved: 9, sick: 9, nerves: 9, oldAge: 9, lost: 9, glassBolt: 8, backfire: 8, missing: 7, returned: 7, release: 7, joined: 6, glass: 6, lunch: 6, rumour: 6, hat: 6, feedNobody: 5, floor: 5, feed: 4, decor: 4, decorSwap: 4, plant: 3, elder: 3, grown: 2, plantGone: 2, born: 9, bornOdd: 9, bornTwins: 9, breedFail: 7, breedOff: 6, introduced: 6, christened: 4, stormStarts: 7, stormHit: 9, stormHeld: 9, stormMissed: 7, blownAway: 9, washedUp: 5, bloomStarts: 7, bloomCleared: 8, bloomFaded: 6, eggStarts: 7, eggCold: 8, hatchSit: 10, hatchSing: 10, hatchShake: 10, stormHelp: 3, bloomHelp: 3, helpSit: 4, helpSing: 4, helpShake: 4 };
export const weigh = (e) => WEIGHT[e.kind] ?? (/^dil/.test(e.kind) ? 8 : 1);

/** The biggest few things from the last day, oldest first, and not the same thing four times over. */
export function headlines(log, now, most = 4) {
  const used = {};
  return log.filter((e) => now - e.t < 864e5)
    .sort((a, b) => weigh(b) - weigh(a) || b.seq - a.seq)
    .filter((e) => (used[e.kind] = (used[e.kind] ?? 0) + 1) <= 2)
    .slice(0, most).sort((a, b) => a.seq - b.seq);
}
