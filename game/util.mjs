export const HOUR = 3600000;
export const DAY = 24 * HOUR;
export const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

// Seeded randomness that lives inside the saved reef. Two people opening the reef
// at once therefore compute the same history, whichever of them gets to save it.
export function roll(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (state, [lo, hi]) => lo + roll(state) * (hi - lo);
/** Has anyone been in lately? Nothing new begins in an abandoned reef. */
export const watched = (state, t, within) => Object.values(state.players).some((p) => t - p.activeAt < within);
/** A fixed number from 0 to 1 for a piece of text, for things that must come out the same every time they're asked. */
export function hash01(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const pick = (state, list) => list[Math.floor(roll(state) * list.length)];

export class GameError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}

// ---- Eastern time ------------------------------------------------------
const easternDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
});
const dayCache = new Map();
export function dayKey(ms) {
  const h = Math.floor(ms / HOUR);
  let k = dayCache.get(h);
  if (k === undefined) {
    if (dayCache.size > 5000) dayCache.clear();
    k = easternDay.format(new Date(h * HOUR));
    dayCache.set(h, k);
  }
  return k;
}

// First instant of the next Eastern day. Bisects, so clock changes need no special case.
export function nextMidnight(ms) {
  const today = dayKey(ms);
  let lo = ms, hi = ms + 26 * HOUR;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (dayKey(mid) === today) lo = mid; else hi = mid;
  }
  return hi;
}

const ONES = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
export const countWord = (n) => ONES[n] ?? String(n);
export function spanText(ms) {
  const h = Math.max(1, Math.round(ms / HOUR));
  if (h < 36) return `${h} hour${h === 1 ? '' : 's'}`;
  const d = Math.round(h / 24);
  return `${d} days`;
}
