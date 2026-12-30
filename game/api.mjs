import { randomBytes, scryptSync, createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { BALANCE as B } from './balance.mjs';
import { VERSION, advance, freshReef, upgrade } from './sim.mjs';
import { EVENTS, startEvent } from './events.mjs';
import { act, christen, addPlayer, nameKey, viewFor, visit, FREE } from './rules.mjs';
import { pose, DILEMMAS } from './dilemmas.mjs';
import { startChapter, contribute } from './chapters.mjs';
import { CHAPTERS } from '../public/js/shared/story.js';
import { sight, arrive } from './guide.mjs';
import { transact } from './store.mjs';
import { snapName, tidy, resume, checkSave, summary } from './snapshots.mjs';
import { GameError, HOUR, dayKey } from './util.mjs';
import { LIMITS, cleanText } from '../public/js/shared/parts.js';
import { VISITORS } from '../public/js/shared/finds.js';

const sha = (v) => createHash('sha256').update(String(v ?? '')).digest();
const same = (a, b) => timingSafeEqual(sha(a), sha(b));
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

/**
 * env: { key, secret, adminKey, live } - `live` is true only on the published site.
 * On anything else a test panel can skip time; on the live site that code is unreachable.
 */
export function createApi({ backend, env, realNow = Date.now, scryptN = 4096 }) {
  const hashPin = (pin, salt) => scryptSync(`${pin}:${env.secret}`, salt, 32, { N: scryptN }).toString('base64url');
  const sign = (p) => createHmac('sha256', env.secret).update(`${env.scope}:${p.id}:${p.epoch}:${p.joinedAt}`).digest('base64url');
  const tokenFor = (p) => `${p.id}.${sign(p)}`;
  const create = () => freshReef(realNow(), randomBytes(4).readUInt32LE());
  const clockOf = (s) => Math.max(s.simAt, realNow() + (env.live ? 0 : s.clock));

  function whoIs(s, req) {
    const [id, sig] = (req.headers.get('x-reef-token') ?? '').split('.');
    const p = id && Object.hasOwn(s.players, id) ? s.players[id] : null;
    if (!p || !same(sig, sign(p))) throw new GameError('signed-out', 'The reef doesn’t recognize you. Sign in again.', 401);
    return p;
  }

  // `what` is the player action behind this change, for the permanent history. Never put a PIN in it.
  const run = (change, what) => transact(backend, create, (s) => {
    const now = clockOf(s);
    const newDay = dayKey(s.simAt) !== dayKey(s.simAt + Math.floor((now - s.simAt) / HOUR) * HOUR);
    // The last save of each day is kept for good, and so is the last one in an older format.
    const keep = s.v !== VERSION ? snapName(s, `before-v${VERSION}`) : newDay ? snapName(s, 'daily') : null;
    upgrade(s);
    if (keep) tidy(s);
    const moved = advance(s, now);
    const { result, dirty } = change(s, now);
    if (what && dirty) (s.actions ??= []).push({ at: now, by: result.id, ...what, outcome: result.outcome });
    return { result, dirty: dirty || moved, keep };
  });

  const asked = (route, { actId, type = route, ...input }) => ({ type, input });
  const view = (s, p, now) => viewFor(s, p, now, { preview: !env.live });

  const routes = {
    async 'POST enter'(req, body) {
      const name = cleanText(body.name, LIMITS.playerName);
      const pin = String(body.pin ?? '');
      if (!name || !/[\p{L}\p{N}]/u.test(name)) throw new GameError('no-name', 'Pick a name with at least one letter or number.');
      if (!/^\d{4,8}$/.test(pin)) throw new GameError('bad-pin', 'The PIN is 4 to 8 digits.');
      const returning = body.mode === 'back';
      const { result, state } = await run((s, now) => {
        const p = Object.values(s.players).find((o) => o.key === nameKey(name));
        if (!p) {
          if (returning) return { result: { error: new GameError('unknown', 'Nobody by that name works here. Check the spelling, or start fresh.', 404) } };
          const salt = randomBytes(12).toString('base64url');
          return { dirty: true, result: { id: addPlayer(s, now, { name, pin: { salt, hash: hashPin(pin, salt) } }).id, isNew: true } };
        }
        if (p.lockUntil > now) {
          const mins = Math.ceil((p.lockUntil - now) / 60000);
          return { result: { error: new GameError('locked', `Too many wrong PINs. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`, 429) } };
        }
        if (!p.pin) { // cleared by the admin script: next PIN given becomes the PIN
          const salt = randomBytes(12).toString('base64url');
          p.pin = { salt, hash: hashPin(pin, salt) };
        } else if (!same(hashPin(pin, p.pin.salt), p.pin.hash)) {
          p.fails = (p.fails ?? 0) + 1;
          if (p.fails >= B.pinTries) {
            p.locks = (p.locks ?? 0) + 1;
            p.lockUntil = now + Math.min(24 * HOUR, B.pinLockMinutes * 60000 * 2 ** (p.locks - 1));
            p.fails = 0;
          }
          return { dirty: true, result: { error: returning
            ? new GameError('wrong-pin', 'Wrong PIN. The fish are pretending not to look.', 403)
            : new GameError('name-taken', 'That name is taken. If it’s you, use your PIN. If not, pick another.', 409) } };
        }
        p.fails = 0; p.locks = 0;
        return { dirty: true, result: { id: p.id, isNew: false } };
      });
      if (result.error) throw result.error;
      return { token: tokenFor(state.players[result.id]), isNew: result.isNew };
    },

    async 'POST visit'(req) {
      const { result } = await run((s, now) => {
        const p = whoIs(s, req);
        const saw = sight(s, p, now), v = visit(s, p, now);
        return { dirty: saw || v.changed, result: { build: (st) => ({ reef: view(st, st.players[p.id], now), gone: v.gone, awayMs: v.awayMs, visitId: v.visitId }), s } };
      });
      return result.build(result.s);
    },

    async 'GET reef'(req) {
      const have = Number(new URL(req.url).searchParams.get('rev') ?? -1);
      const { result, state } = await run((s, now) => { const p = whoIs(s, req); return { dirty: sight(s, p, now), result: { id: p.id, now } }; });
      if (state.rev === have) return { same: true };
      return { reef: view(state, state.players[result.id], result.now) };
    },

    async 'POST act'(req, body) {
      const { result, state } = await run((s, now) => {
        const p = whoIs(s, req);
        const outcome = act(s, p, now, body);
        if (!outcome.repeat) p.seen = s.seq;
        return { dirty: !outcome.repeat, result: { outcome, id: p.id, now } };
      }, asked('act', body));
      return { outcome: result.outcome, reef: view(state, state.players[result.id], result.now) };
    },

    async 'POST name'(req, body) {
      const { result, state } = await run((s, now) => { const p = whoIs(s, req); const outcome = christen(s, p, now, body); p.seen = s.seq; return { dirty: !outcome.repeat, result: { outcome, id: p.id, now } }; }, asked('name', body));
      return { outcome: result.outcome, reef: view(state, state.players[result.id], result.now) };
    },

    async 'POST free'(req, body) {
      if (!Object.hasOwn(FREE, body.type)) throw new GameError('bad-request', 'That isn’t a thing you can do here.');
      const { result, state } = await run((s, now) => { const p = whoIs(s, req); const outcome = FREE[body.type](s, p, now, body); p.activeAt = now; p.seen = s.seq; return { dirty: !outcome.repeat, result: { outcome, id: p.id, now } }; }, asked('free', body));
      return { outcome: result.outcome, reef: view(state, state.players[result.id], result.now) };
    },

    // Preview only: skip time, start an event, or start over.
    async 'POST lab'(req, body) {
      if (env.live) throw new GameError('not-found', 'No such place.', 404);
      if (body.event) {
        if (!Object.hasOwn(EVENTS, body.event)) throw new GameError('bad-request', 'No such event.');
        await run((s, now) => { whoIs(s, req); startEvent(s, body.event, now); return { dirty: true }; });
        return { started: body.event };
      }
      if (body.visitor) {
        if (!VISITORS.some((v) => v.id === body.visitor)) throw new GameError('bad-request', 'No such animal.');
        await run((s, now) => { whoIs(s, req); arrive(s, body.visitor, now); return { dirty: true }; });
        return { started: body.visitor };
      }
      if (body.ask) {
        const { result } = await run((s, now) => { const p = whoIs(s, req); p.ask = null; const ok = pose(s, p, now, Object.hasOwn(DILEMMAS, body.ask) ? body.ask : undefined); return { dirty: ok, result: ok }; });
        if (!result) throw new GameError('nobody', 'None of yours has anything to say yet. They need to be half a day old, and awake.');
        return { started: 'ask' };
      }
      if (body.chapter) {
        if (body.chapter !== 'more' && !CHAPTERS.some((c) => c.id === body.chapter)) throw new GameError('bad-request', 'No such chapter.');
        await run((s, now) => { const p = whoIs(s, req); if (body.chapter !== 'more') startChapter(s, now, body.chapter); else if (s.chapter) for (let i = Math.ceil(s.chapter.goal / 3); i > 0; i -= 2) contribute(s, p, now, 'answer'); return { dirty: true }; });
        return { started: body.chapter };
      }
      const hours = Number(body.skipHours);
      if (body.wipe === true) {
        await transact(backend, create, (s) => {
          whoIs(s, req);
          const rev = s.rev, keep = snapName(s, 'before-wipe');
          for (const k of Object.keys(s)) delete s[k];
          Object.assign(s, create(), { rev });
          return { dirty: true, keep };
        });
        return { wiped: true };
      }
      if (!(hours > 0 && hours <= 24 * 30)) throw new GameError('bad-request', 'Skip between 1 hour and 30 days.');
      await run((s) => { whoIs(s, req); s.clock += hours * HOUR; return { dirty: true }; });
      await run(() => ({})); // time passes the way it does for any visit, daily copy included
      return { skipped: hours };
    },

    // Owner's tools, used by `npm run admin`.
    async 'POST admin'(req, body) {
      if (!env.adminKey || !same(req.headers.get('x-reef-admin'), env.adminKey)) throw new GameError('not-found', 'No such place.', 404);
      // These read or replace the save itself, untouched by upgrades or passing time.
      if (body.do === 'export') return { result: (await backend.read())?.state ?? null };
      if (body.do === 'snapshots') return { result: (await backend.list('snap/')).map((k) => k.slice(5)) };
      if (body.do === 'read') return { result: await backend.get(`snap/${body.name}`) };
      if (body.do === 'snapshot') {
        const s = (await backend.read())?.state;
        if (!s) throw new GameError('unknown', 'There is no reef to save yet.', 404);
        const name = snapName(s, 'by-hand');
        await backend.keep(`snap/${name}`, s);
        return { result: `Saved ${name}` };
      }
      if (body.do === 'restore') {
        const saved = body.state ?? (await backend.get(`snap/${body.name}`));
        if (!saved) throw new GameError('unknown', 'No snapshot by that name.', 404);
        const now = realNow();
        checkSave(saved, now);
        if (body.yes !== true) return { result: { now: summary((await backend.read())?.state), wouldBecome: summary(saved) } };
        const { result } = await transact(backend, create, (s) => {
          const rev = s.rev, name = snapName(s, 'before-restore');
          for (const k of Object.keys(s)) delete s[k];
          Object.assign(s, resume(upgrade(structuredClone(saved)), now), { rev });
          return { dirty: true, result: rev ? name : null, keep: name };
        });
        return { result: result ? `Restored. What it replaced is saved as ${result}` : 'Restored. There was no reef there before.' };
      }
      const { result } = await run((s) => {
        const player = () => {
          const p = Object.values(s.players).find((o) => o.key === nameKey(cleanText(body.name, LIMITS.playerName)));
          if (!p) throw new GameError('unknown', 'No player by that name.', 404);
          return p;
        };
        if (body.do === 'players') return { result: Object.values(s.players).map((p) => ({ name: p.name, joinedAt: new Date(p.joinedAt).toISOString(), lastActive: new Date(p.activeAt).toISOString(), creatures: s.creatures.filter((c) => c.owner === p.id).map((c) => `${c.id} ${c.name}`) })) };
        if (body.do === 'reset-pin') { const p = player(); p.pin = null; p.epoch++; p.fails = 0; p.lockUntil = 0; p.locks = 0; return { dirty: true, result: `${p.name} can now sign in with any new PIN. Tell them to do it soon.` }; }
        if (body.do === 'bottles') return { result: s.bottles.map((b) => `${b.id} ${s.players[b.by]?.name}: ${b.text}`) };
        if (body.do === 'remove-bottle') {
          const b = s.bottles.find((o) => o.id === body.id);
          if (!b) throw new GameError('unknown', 'No bottle with that id.', 404);
          s.bottles = s.bottles.filter((o) => o !== b);
          return { dirty: true, result: 'Removed the bottle.' };
        }
        if (body.do === 'remove-creature') {
          const c = s.creatures.find((o) => o.id === body.id);
          if (!c) throw new GameError('unknown', 'No creature with that id.', 404);
          s.creatures = s.creatures.filter((o) => o !== c);
          s.nests = s.nests.filter((n) => n.a !== c.id && n.b !== c.id);
          s.log = s.log.filter((e) => !e.who?.includes(c.id));
          return { dirty: true, result: `Removed ${c.name} and the log lines about it.` };
        }
        throw new GameError('bad-request', 'Unknown admin command.');
      });
      return { result };
    },
  };

  return async function handle(req) {
    try {
      const route = `${req.method} ${new URL(req.url).pathname.replace(/^\/api\/|\/$/g, '')}`;
      if (!Object.hasOwn(routes, route)) throw new GameError('not-found', 'No such place.', 404);
      if (!env.key || !env.secret) throw new GameError('setup', 'The reef isn’t configured yet.', 500);
      if (route !== 'POST admin' && !same(req.headers.get('x-reef-key'), env.key)) {
        throw new GameError('no-key', 'This link is missing its key. Ask for the invite again.', 403);
      }
      let body = {};
      if (req.method === 'POST') {
        const raw = await req.text();
        const owner = route === 'POST admin' && env.adminKey && same(req.headers.get('x-reef-admin'), env.adminKey); // may send a whole reef back
        if (raw.length > (owner ? 5e6 : 4096)) throw new GameError('too-big', 'That’s too much text for a fish.', 413);
        try { body = raw ? JSON.parse(raw) : {}; } catch { throw new GameError('bad-request', 'That request was malformed.'); }
        if (!body || typeof body !== 'object') throw new GameError('bad-request', 'That request was malformed.');
      }
      return json(await routes[route](req, body));
    } catch (err) {
      if (err instanceof GameError) return json({ error: err.message, code: err.code }, err.status);
      console.error('reef error', err);
      return json({ error: 'Something went wrong on our side of the glass.', code: 'server' }, 500);
    }
  };
}
