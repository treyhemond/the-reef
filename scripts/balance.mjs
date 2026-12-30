// Plays many fake months and prints what the balance numbers do. `npm run balance`
// Half of it at a time, side by side: `npm run balance -- 60 1/2` and `npm run balance -- 60 2/2`
import { advance, alive, freshReef } from '../game/sim.mjs';
import { FREE, act, addPlayer, today } from '../game/rules.mjs';
import { DILEMMAS } from '../game/dilemmas.mjs';
import { notInTheMood } from '../game/breeding.mjs';
import { HOUR, DAY, roll } from '../game/util.mjs';
import { randomGenes, PLANTS, DECOR } from '../public/js/shared/parts.js';

const RUNS = Number(process.argv[2] ?? 60);
const [PART, PARTS] = (process.argv[3] ?? '1/1').split('/').map(Number); let turn = 0;
const START = Date.UTC(2026, 0, 5, 14);
let n = 0, asked = 0;

function normal(s, p, now) {
  const go = (type, x = {}) => { try { return act(s, p, now, { actId: `sim-${n++}-xxxx`, type, x: roll(s), ...x }); } catch { return null; } };
  if (p.ask) { const picks = Object.keys(DILEMMAS[p.ask.kind].choices); try { FREE.answer(s, p, now, { id: p.ask.id, choice: picks[Math.floor(roll(s) * picks.length)] }); asked++; } catch { /* it left */ } }
  const living = alive(s);
  if (s.event && s.event.done < s.event.need) { go('help', { choice: ['sit', 'sing', 'shake'][Math.floor(roll(s) * 3)] }); if (roll(s) < 0.5) go('help', { choice: 'sit' }); }
  if (roll(s) < 0.35) { const ready = living.filter((c) => !notInTheMood(s, c, now)); const a = ready.find((c) => c.owner === p.id), b = ready.find((c) => c !== a); if (a && b) go('breed', { a: a.id, b: b.id }); }
  const hungry = living.filter((c) => c.hunger > 45).length;
  if (s.creatures.filter((c) => c.owner === p.id).length < 4 && roll(s) < 0.8) go('release', { genes: randomGenes(() => roll(s)), name: 'X' + n });
  if (hungry > living.length * 0.3) go('feed');
  if (roll(s) < 0.4 && living.length) go('mischief', { kind: ['glass', 'lunch', 'rumour', 'hat'][Math.floor(roll(s) * 4)], target: living[Math.floor(roll(s) * living.length)].id });
  if (s.plants.length < 14) go('plant', { kind: PLANTS[Math.floor(roll(s) * PLANTS.length)].id });
  if (roll(s) < 0.3) go('decorate', { kind: DECOR[Math.floor(roll(s) * DECOR.length)].id });
}
function griefer(s, p, now) { // only hunters, always harasses other people's, overfeeds the water
  const go = (type, x = {}) => { try { act(s, p, now, { actId: `sim-${n++}-xxxx`, type, ...x }); } catch { /* refused, good */ } };
  go('release', { genes: randomGenes(() => roll(s), 'hunter'), name: 'Doom' });
  const t = alive(s).filter((c) => c.owner !== p.id).sort((a, b) => b.hunger - a.hunger)[0];
  if (t) go('mischief', { kind: 'lunch', target: t.id });
  go('feed'); go('feed'); go('feed');
}

function play({ chance, days, players = 4, grief = false, absentFrom = Infinity, absentDays = 7 }) {
  const s = freshReef(START, (n++ * 7919 + 13) >>> 0);
  const ps = Array.from({ length: players }, (_, i) => addPlayer(s, START, { name: 'P' + i, pin: null }));
  const out = { pop: [] }, ev = {}; let logged = 0;
  const tally = () => { for (const e of s.log) if (e.seq > logged) { logged = e.seq; const k = /^(storm|bloom|egg)Starts$/.exec(e.kind)?.[1]; if (k) ev[k] = (ev[k] ?? 0) + 1; if (/^(stormHeld|bloomCleared|hatch)/.test(e.kind)) ev.won = (ev.won ?? 0) + 1; } };
  for (let d = 0; d < days; d++) {
    ps.forEach((p, i) => {
      const now = START + d * DAY + i * 2 * HOUR;
      advance(s, now);
      if (d >= absentFrom && d < absentFrom + absentDays) return;
      if (grief && i === 0) griefer(s, p, now); else if (roll(s) < chance) normal(s, p, now);
    });
    tally(); out.pop[d] = alive(s).length;
    if (d === absentFrom - 1) out.before = { ...s.totals, pop: alive(s).length };
    if (d === absentFrom + absentDays - 1) out.after = { ...s.totals, pop: alive(s).length, health: avg(alive(s).map((c) => c.health)), hunger: avg(alive(s).map((c) => c.hunger)) };
  }
  const kinds = {};
  for (const g of s.graves) { const k = g.cause.startsWith('Eaten') ? 'eaten' : g.cause; kinds[k] = (kinds[k] ?? 0) + 1; }
  const others = s.creatures.filter((c) => c.owner !== ps[0].id).length;
  return { ...out, ev, s, kinds, others, murk: s.murk, logPerDay: s.seq / days };
}
const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const f = (x) => x.toFixed(1);
const lo = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(a.length * q)];

function report(label, opts, extra) {
  if (turn++ % PARTS !== PART - 1) return;
  asked = 0;
  const rs = Array.from({ length: RUNS }, () => play(opts)), told = rs.map((r) => [...r.s.chapters, ...(r.s.chapter ? [r.s.chapter] : [])]);
  const at = (d) => rs.map((r) => r.pop[d]);
  console.log(`\n== ${label}`);
  console.log('  living on day 3/7/14/30:', [3, 7, 14, 29].filter((d) => d < opts.days).map((d) => `${f(avg(at(d)))} (low ${lo(at(d), 0.1)})`).join('  '));
  const causes = {}; rs.forEach((r) => Object.entries(r.kinds).forEach(([k, v]) => { causes[k] = (causes[k] ?? 0) + v / RUNS; }));
  console.log('  deaths per run:', Object.entries(causes).map(([k, v]) => `${k} ${f(v)}`).join(', ') || 'none');
  console.log(`  released ${f(avg(rs.map((r) => r.s.totals.released)))}, murk ${f(avg(rs.map((r) => r.murk)))}, log lines/day ${f(avg(rs.map((r) => r.logPerDay)))}, born ${f(avg(rs.map((r) => r.s.totals.born ?? 0)))}, events ${['storm', 'bloom', 'egg'].map((k) => `${k} ${f(avg(rs.map((r) => r.ev[k] ?? 0)))}`).join(' ')}, won ${f(avg(rs.map((r) => r.ev.won ?? 0)))}`);
  console.log(`  dilemmas answered ${f(asked / RUNS)}, chapters begun ${f(avg(told.map((c) => c.length)))}, first one finished in ${Math.round(told.filter((c) => c[0]?.doneAt).length / RUNS * 100)}% (day ${f(avg(told.filter((c) => c[0]?.doneAt).map((c) => (c[0].doneAt - START) / DAY)))}), otherwise got to stage ${f(avg(told.filter((c) => c[0] && !c[0].doneAt).map((c) => c[0].stage)))} of 3`);
  extra?.(rs);
}
const gap = (rs) => {
  console.log(`  before the gap: ${f(avg(rs.map((r) => r.before.pop)))} living. After: ${f(avg(rs.map((r) => r.after.pop)))} (worst ${Math.min(...rs.map((r) => r.after.pop))}), health ${f(avg(rs.map((r) => r.after.health)))}, hunger ${f(avg(rs.map((r) => r.after.hunger)))}`);
  console.log(`  a week later: ${f(avg(rs.map((r) => r.pop.at(-1))))} living, health ${f(avg(rs.map((r) => avg(alive(r.s).map((c) => c.health)))))}`);
};
console.time('took');
report('4 friends, each visits about every other day', { chance: 0.5, days: 30 });
report('3 friends, twice a week each', { chance: 0.28, days: 30, players: 3 });
report('Keen: 4 friends daily', { chance: 1, days: 30 });
report('Everyone vanishes for a week on day 14', { chance: 0.5, days: 28, absentFrom: 14 }, gap);
report('Everyone vanishes for a month', { chance: 0.5, days: 51, absentFrom: 14, absentDays: 30 }, gap);
report('Same 3 friends plus one determined vandal', { chance: 0.5, days: 30, grief: true }, (rs) => console.log(`  creatures not owned by the vandal at the end: ${f(avg(rs.map((r) => r.others)))} (worst ${Math.min(...rs.map((r) => r.others))})`));
console.timeEnd('took');
