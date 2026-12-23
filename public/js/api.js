const KEY = 'reef.key', TOKEN = 'reef.token';
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return memory[k] ?? null; } }, set: (k, v) => { memory[k] = v; try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } } };
const memory = {};
export { store };

// The invite key rides after the # so it never lands in server logs. It stays in the
// address bar on purpose: that way "open in browser" and "copy link" keep working.
export function readKey() {
  const found = /[#&]k=([\w-]+)/.exec(location.hash)?.[1];
  if (found) store.set(KEY, found);
  else if (store.get(KEY)) history.replaceState(null, '', `#k=${store.get(KEY)}`);
  return store.get(KEY);
}
// Previews only: ?lab=name plays in a separate throwaway tank. The live site ignores it.
const lab = new URLSearchParams(location.search).get('lab');
export const inviteLink = () => `${location.origin}/#k=${store.get(KEY)}`;
export const signedIn = () => !!store.get(TOKEN);
export const setToken = (t) => store.set(TOKEN, t);

async function send(method, path, body, tries = 1) {
  for (let i = 1; ; i++) {
    let res;
    try {
      res = await fetch(`/api/${path}`, { method, cache: 'no-store', headers: { 'x-reef-key': store.get(KEY) ?? '', 'x-reef-token': store.get(TOKEN) ?? '', ...(lab ? { 'x-reef-lab': lab } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    } catch { res = null; }
    // Retrying is safe: every action carries an id the server remembers.
    if ((!res || res.status >= 502) && i < tries) { await new Promise((r) => setTimeout(r, 700 * i)); continue; }
    if (!res) throw Object.assign(new Error('Can’t reach the reef. Check your connection.'), { code: 'offline' });
    const data = await res.json().catch(() => null);
    if (res.ok && data) return data;
    throw Object.assign(new Error(data?.error ?? (res.status === 429 ? 'Easy. Give it a minute.' : 'The reef is not answering. Try again in a moment.')), { code: data?.code ?? `http-${res.status}` });
  }
}
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
export const api = {
  enter: (name, pin, mode) => send('POST', 'enter', { name, pin, mode }),
  visit: () => send('POST', 'visit', {}, 3),
  poll: (rev) => send('GET', `reef?rev=${rev}`),
  act: (type, extra) => send('POST', 'act', { actId: newId(), type, ...extra }, 3),
  free: (type, extra) => send('POST', 'free', { actId: newId(), type, ...extra }, 3),
  name: (id, name, plaque) => send('POST', 'name', { id, name, plaque }, 3),
  lab: (body) => send('POST', 'lab', body),
};
