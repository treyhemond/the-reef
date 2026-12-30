// One shared goal at a time, about a month each. Everything anybody does moves it along, it changes the
// tank for good in three stages, and what was reached is kept even if the month runs out.
import { BALANCE as B } from './balance.mjs';
import { say, namesList } from './log.mjs';
import { HOUR, DAY, clamp, watched, nextMidnight, dayKey } from './util.mjs';
import { CHAPTERS, STAGES, chapterOf } from '../public/js/shared/story.js';

const monthOf = (t) => dayKey(t).slice(0, 7);
function endOfMonth(t) { let at = t; const m = monthOf(t); while (monthOf(at) === m) at = nextMidnight(at); return at; }

function goalFor(s, t) {
  const recent = Object.values(s.players).filter((p) => t - p.activeAt < B.chapterActiveDays * DAY).length;
  return Math.round(clamp(B.chapterBase + B.chapterPerPlayer * recent, B.chapterMin, B.chapterMax));
}
export const finished = (s, id) => (s.landmarks[id] ?? 0) >= STAGES;

export function startChapter(s, t, kind) {
  let endsAt = endOfMonth(t);
  if (endsAt - t < B.chapterMinDays * DAY) endsAt = endOfMonth(endsAt); // too late in the month: take the next one as well
  const month = Number(monthOf(endsAt - DAY).slice(5)), left = CHAPTERS.filter((c) => !finished(s, c.id));
  const next = chapterOf(kind) ?? left.find((c) => c.months.includes(month)) ?? left[0];
  if (!next) return false; // all done. The reef can just be a reef
  const goal = goalFor(s, t), stage = s.landmarks[next.id] ?? 0;
  s.landmarks[next.id] = stage;
  s.chapter = { kind: next.id, at: t, endsAt, goal, done: Math.ceil(goal * stage / STAGES), stage, by: {}, from: { ...s.totals }, doneAt: null };
  say(s, t, 'chapterStarts', { x: next.title });
  return true;
}

function reach(s, t) {
  const ch = s.chapter, it = chapterOf(ch.kind);
  while (ch.stage < STAGES && ch.done >= ch.goal * (ch.stage + 1) / STAGES) {
    ch.stage++;
    s.landmarks[ch.kind] = Math.max(s.landmarks[ch.kind] ?? 0, ch.stage);
    say(s, t, 'chapterStage', { x: it.stages[ch.stage - 1] });
  }
  if (ch.stage >= STAGES && !ch.doneAt) { ch.doneAt = t; ch.endsAt = Math.min(ch.endsAt, t + B.chapterRestDays * DAY); say(s, t, 'chapterDone', { x: namesList(Object.keys(ch.by).map((id) => s.players[id]?.name).filter(Boolean)) }); }
}

/** Something somebody did. Returns what it was worth. */
export function contribute(s, player, t, type) {
  const ch = s.chapter; if (!ch || ch.doneAt) return 0;
  const triple = chapterOf(ch.kind).triple.includes(type);
  const worth = type === 'answer' ? B.chapterAnswer : type === 'dig' ? (triple ? 1 : 0) : triple ? 3 : 1;
  if (!worth) return 0;
  const counted = Math.min(worth, ch.goal - ch.done);
  ch.done += counted;
  ch.by[player.id] = (ch.by[player.id] ?? 0) + counted;
  reach(s, t);
  return worth;
}

/** Hourly. */
export function story(s, t) {
  const ch = s.chapter;
  if (!ch) {
    if (t - s.born >= B.chapterAfterHours * HOUR && s.creatures.length && watched(s, t, B.eventNeedsVisitWithinHours * HOUR)) startChapter(s, t);
    return;
  }
  if (t >= ch.endsAt) {
    const { from, ...kept } = ch, diff = (k) => (s.totals[k] ?? 0) - (from[k] ?? 0);
    s.chapters.push({ ...kept, endedAt: t, stats: { released: diff('released'), born: diff('born'), eaten: diff('eaten'), dead: diff('dead') } });
    s.chapter = null;
    if (!ch.doneAt) say(s, t, 'chapterShort', { x: chapterOf(ch.kind).title });
    return;
  }
  // As with events: if people drift off it gets easier, but it never finishes by itself.
  if (!ch.doneAt) { ch.goal = Math.max(ch.done + 1, Math.min(ch.goal, goalFor(s, t))); reach(s, t); }
}

export const storyView = (s) => ({
  chapter: s.chapter && (({ from, ...ch }) => ch)(s.chapter), past: s.chapters.slice(-12), landmarks: s.landmarks,
});
