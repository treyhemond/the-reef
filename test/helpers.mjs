import { createApi } from '../game/api.mjs';
import { randomGenes } from '../public/js/shared/parts.js';

// Behaves like Blobs: returns copies, and refuses stale writes. Pass lag:true for contention tests.
export function fakeBackend({ lag = false } = {}) {
  let text = null, version = 0;
  const wait = lag ? () => new Promise((r) => setTimeout(r, Math.random() * 4)) : async () => {};
  const b = {
    writes: 0, refused: 0, kept: {},
    async read() { await wait(); const snap = text && { state: JSON.parse(text), tag: `"${version}"` }; await wait(); return snap; },
    async write(state, tag) {
      const next = JSON.stringify(state); await wait();
      if (tag ? tag !== `"${version}"` || !text : text) { b.refused++; return false; }
      text = next; version++; b.writes++; return true;
    },
    async keep(key, value) { await wait(); if (b.full) throw new Error('storage is down'); b.kept[key] ??= structuredClone(value); },
    async get(key) { return structuredClone(b.kept[key] ?? null); },
    async list(prefix) { return Object.keys(b.kept).filter((k) => k.startsWith(prefix)).sort(); },
    peek: () => JSON.parse(text),
    edit(fn) { const s = JSON.parse(text); fn(s); text = JSON.stringify(s); version++; },
  };
  return b;
}

export function world({ live = false, start = Date.UTC(2026, 5, 10, 16), lag = false } = {}) {
  const backend = fakeBackend({ lag });
  const clock = { now: start };
  const handle = createApi({ backend, env: { key: 'k', secret: 's', adminKey: 'a', live, scope: 'test' }, realNow: () => clock.now, scryptN: 64 });
  let n = 0;
  const call = async (method, path, body, headers = {}) => {
    const res = await handle(new Request(`http://x/api/${path}`, { method, headers: { 'x-reef-key': 'k', ...headers }, body: body && JSON.stringify(body) }));
    return { status: res.status, ...(await res.json()) };
  };
  const join = async (name, pin = '1234', mode = 'new') => {
    const r = await call('POST', 'enter', { name, pin, mode });
    if (!r.token) throw Object.assign(new Error(r.error), r);
    const h = { 'x-reef-token': r.token };
    return {
      token: r.token,
      visit: () => call('POST', 'visit', {}, h),
      reef: (rev = -1) => call('GET', `reef?rev=${rev}`, undefined, h),
      act: (type, x = {}) => call('POST', 'act', { actId: `act-${n++}-zzzz`, type, ...x }, h),
      release: (name, over = {}) => call('POST', 'act', { actId: `act-${n++}-zzzz`, type: 'release', name, plaque: 'A thing.', genes: randomGenes(Math.random, 'grazer'), ...over }, h),
      free: (type, x = {}) => call('POST', 'free', { type, ...x }, h),
      lab: (body) => call('POST', 'lab', body, h),
    };
  };
  return { backend, clock, call, join };
}
