// Permanent copies of the reef, and putting one back.
// `snap/<day>-r<rev>-<why>` is the whole reef, exactly as it was saved, with everything players did since the copy
// before it (`actions`) and every log line. Never overwritten or deleted by the game.
import { advance, upgrade } from './sim.mjs';
import { viewFor } from './rules.mjs';
import { BALANCE as B } from './balance.mjs';
import { GameError, HOUR, dayKey } from './util.mjs';

export const snapName = (s, why) => `${dayKey(s.simAt)}-r${s.rev}-${why}`;

/** Makes room. Only for a save that first stores a snapshot, which still has all of this. */
export function tidy(s) {
  s.actions = [];
  if (s.log.length > B.logKeep) s.log.splice(0, s.log.length - B.logKeep);
  if (s.graves.length > B.graveKeep) s.graves.length = B.graveKeep;
}

// What already happened keeps its dates. Everything else in a reef is still running.
const HISTORY = new Set(['born', 'log', 'graves', 'guide', 'shells', 'sightings', 'records', 'players', 'genes', 'chapters']);
function shift(o, by) {
  for (const [k, v] of Object.entries(o)) {
    if (HISTORY.has(k)) continue;
    if (typeof v === 'number' && v > 1e12) o[k] = v + by; // only a moment in time is this large
    else if (v && typeof v === 'object') shift(v, by);
  }
}

/** Carry on from where a saved reef stopped, as if it had been paused: nobody ages or starves for the time in between. */
export function resume(s, now) {
  const by = now - s.simAt;
  shift(s, by);
  for (const p of Object.values(s.players)) p.activeAt += by; // never joinedAt: sign-ins depend on it
  for (const p of Object.values(s.players)) { if (p.ask) shift(p.ask, by); if (p.askedAt) p.askedAt += by; }
  s.simAt = now; s.clock = 0;
  return s;
}

const KEPT = ['creatures', 'plants', 'decor', 'graves', 'nests', 'bottles'];
/** Can this version of the game open that save without losing anyone? Throws if not; never changes `saved`. */
export function checkSave(saved, now) {
  const bad = (why) => { throw new GameError('bad-save', `This version of the game can’t open that save: ${why}.`); };
  if (!saved || typeof saved !== 'object' || !Number.isFinite(saved.v) || !Number.isFinite(saved.simAt) || !Number.isFinite(saved.rev)
    || !saved.players || typeof saved.players !== 'object' || ![saved.creatures, saved.plants, saved.decor, saved.graves, saved.log].every(Array.isArray)) bad('it isn’t a complete reef');
  try {
    const s = upgrade(structuredClone(saved));
    for (const id of Object.keys(saved.players)) if (s.players[id]?.name !== saved.players[id].name) bad(`it loses the player ${saved.players[id].name}`);
    for (const list of KEPT) for (const it of saved[list] ?? []) if (!s[list].some((o) => o.id === it.id)) bad(`it loses ${it.name ?? it.id} from ${list}`);
    if (s.log.length !== saved.log.length) bad('it loses log lines');
    resume(s, now);
    advance(s, now + 2 * HOUR);
    for (const p of Object.values(s.players)) JSON.stringify(viewFor(s, p, now + 2 * HOUR));
  } catch (err) { if (err instanceof GameError) throw err; bad(err.message); }
}

export const summary = (s) => s && ({
  savedAt: new Date(s.simAt).toISOString(), saveVersion: s.v, rev: s.rev, players: Object.values(s.players).map((p) => p.name),
  creatures: s.creatures.map((c) => c.name), plants: s.plants.length, decorations: s.decor.length, graves: s.graves.length, logLines: s.log.length,
});
