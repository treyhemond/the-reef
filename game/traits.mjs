// Who gets which personality, and what it does to the numbers.
import { BALANCE as B } from './balance.mjs';
import { TRAITS } from '../public/js/shared/story.js';
import { roll, pick, hash01 } from './util.mjs';

export const is = (c, trait) => c.trait === trait;
/** How much a trait changes a rate, or 1. */
export const by = (c, what) => B.traits[c.trait]?.[what] ?? 1;

/** A new arrival gets any. A baby often takes after a parent. */
export function traitFor(s, parents = []) {
  const from = parents.filter((p) => p.trait);
  return from.length && roll(s) < B.traitInherit ? pick(s, from).trait : pick(s, TRAITS).id;
}
/** For animals from before traits: always the same answer for the same animal. */
export const traitFrom = (s, c) => TRAITS[Math.floor(hash01(`${s.born}${c.id}trait`) * TRAITS.length)].id;

/** Pick one from a list, with some counting for more. */
export function lean(s, list, trait) {
  const more = list.filter((c) => is(c, trait));
  return more.length && roll(s) < B.traitLean ? pick(s, more) : pick(s, list);
}
