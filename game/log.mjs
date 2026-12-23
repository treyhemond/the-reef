import { LINES } from './lines.mjs';
import { BALANCE as B } from './balance.mjs';
import { bodyOf, article } from '../public/js/shared/parts.js';
import { roll } from './util.mjs';

const poss = (name) => `${name}’s`;
export const ownerName = (state, c) => (c.owner === 'all' ? 'Everyone' : state.players[c.owner]?.name ?? 'Nobody');
export const namesList = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? 'nobody');
export const fullName = (state, c) => `${poss(ownerName(state, c))} ${bodyOf(c.genes).noun} ${c.name}`;

// Single pass, so a player who names a creature "{d}" gets a creature named "{d}".
export function say(state, t, kind, { c, d, player, x, actor, who } = {}) {
  const lines = LINES[kind];
  const recent = (state.recentLines[kind] ??= []);
  const fresh = lines.map((_, i) => i).filter((i) => !recent.includes(i));
  const index = fresh[Math.floor(roll(state) * fresh.length)] ?? 0;
  recent.push(index);
  while (recent.length > Math.min(lines.length - 1, Math.ceil(lines.length * 0.6))) recent.shift();

  const vars = {
    c: c && fullName(state, c), n: c?.name, d: d && fullName(state, d), dn: d?.name, p: player?.name, x,
  };
  const text = lines[index].replace(/\b([Aa]) (?=\{x\})/g, (m, a) => (article(x ?? '') === 'an' ? `${a}n ` : m)).replace(/\{(c|n|dn|d|p|x)\}/g, (m, k) => vars[k] ?? m);
  const last = state.log[state.log.length - 1];
  state.log.push({
    seq: ++state.seq, t: Math.max(t, last?.t ?? 0), kind,
    text: text[0].toUpperCase() + text.slice(1),
    ...(actor ? { actor } : {}),
    ...(who || c || d ? { who: who ?? [c?.id, d?.id].filter(Boolean) } : {}),
  });
  if (state.log.length > B.logKeep) state.log.splice(0, state.log.length - B.logKeep);
}
