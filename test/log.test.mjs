import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, freshReef } from '../game/sim.mjs';
import { addPlayer, act, christen, FREE } from '../game/rules.mjs';
import { notInTheMood } from '../game/breeding.mjs';
import { DILEMMAS } from '../game/dilemmas.mjs';
import { LINES } from '../game/lines.mjs';
import { tidy } from '../game/snapshots.mjs';
import { DAY } from '../game/util.mjs';
import { randomGenes } from '../public/js/shared/parts.js';
import { shellsFor, sight } from '../game/guide.mjs';

test('every kind of log line turns up and fills in completely over a long, busy life', () => {
  let q = 11; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647;
  const t0 = Date.UTC(2026, 0, 1); const s = freshReef(t0, 7);
  const ps = ['Sam', 'Trey', 'Chris'].map((name) => addPlayer(s, t0, { name, pin: null }));
  const seen = new Set(); let n = 0, checkedSeq = 0;
  for (let d = 0; d < 900; d++) for (const p of ps) {
    const now = t0 + d * DAY; advance(s, now);
    const living = s.creatures.filter((c) => c.status === 'alive'), some = () => living[Math.floor(rnd() * living.length)]?.id;
    const own = living.filter((c) => c.owner === p.id && !notInTheMood(s, c, now))[0]?.id;
    const tries = [
      { type: 'help', choice: ['sit', 'sing', 'shake'][Math.floor(rnd() * 3)] }, { type: 'breed', a: own, b: some() }, { type: 'release', name: 'F' + n, genes: randomGenes(rnd) },
      ...(d % 4 ? [] : [{ type: 'feed' }]), { type: 'mischief', kind: ['glass', 'lunch', 'rumour', 'hat'][n % 4], target: some() }, { type: 'plant', kind: 'grass' }, { type: 'decorate', kind: 'anchor' },
    ];
    for (const x of shellsFor(s, p, now)) FREE.dig(s, p, now, { id: x.id });
    if (d % 9 === 0) FREE.bottle(s, p, now, { text: 'hello' });
    sight(s, p, now);
    if (p.ask && rnd() < 0.25) try { const c = Object.keys(DILEMMAS[p.ask.kind].choices); FREE.answer(s, p, now, { id: p.ask.id, choice: c[Math.floor(rnd() * c.length)] }); } catch (e) { if (e.code !== 'over') throw e; }
    if (s.chapter && [0, 2].includes(d % 50)) s.chapter.endsAt = now; // once with it done, once without
    if (d % 120 === 0) s.landmarks = {};
    for (const a of tries.filter((x) => x.type !== 'help' || d % 60 < 40)) try { act(s, p, now, { actId: `t-${n++}-aaaaaa`, ...a }); } catch (e) { if (!e.code) throw e; }
    const baby = s.creatures.find((c) => c.unnamed && c.owner === p.id); if (baby && rnd() < 0.5) christen(s, p, now, { id: baby.id, name: 'Proper ' + n });
    for (const e of s.log) if (e.seq > checkedSeq) { assert.doesNotMatch(e.text, /\{\w+\}|undefined|null|NaN|\[object/); seen.add(e.kind); checkedSeq = e.seq; }
    tidy(s); // as each day's snapshot does
  }
  const never = Object.keys(LINES).filter((k) => !seen.has(k) && !['empty', 'feedNobody', 'nerves', 'starved', 'floor', 'sick', 'stormMissed', 'betrayed', 'bornTwins'].includes(k));
  assert.deepEqual(never, []);
});
