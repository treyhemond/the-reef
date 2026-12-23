// The whole reef is one JSON document. Every change is: read it with its version tag,
// change a copy, write it back only if the tag still matches. If someone else got there
// first the write is refused and we start again from what they saved, so nobody's change
// is ever overwritten.
import { GameError } from './util.mjs';

const KEY = 'reef';
const MAX_TRIES = 14;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Adapter around a Netlify Blobs store (anything with the same methods works). */
export function blobBackend(store) {
  return {
    async read() {
      const hit = await store.getWithMetadata(KEY, { type: 'json', consistency: 'strong' });
      if (!hit) return null;
      if (!hit.etag) throw new Error('Blob came back without a version tag; refusing to continue.');
      return { state: hit.data, tag: hit.etag };
    },
    async write(state, tag) {
      const res = await store.setJSON(KEY, state, tag ? { onlyIfMatch: tag } : { onlyIfNew: true });
      return res.modified;
    },
    async backup(state, slot) { await store.setJSON(`backup-${slot}`, state); },
  };
}

/**
 * change(state) returns { result, dirty }. It may run several times, always on fresh state,
 * so it must have no side effects outside `state`. Throwing leaves the reef untouched.
 */
export async function transact(backend, create, change) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const current = await backend.read();
    const state = current ? current.state : create();
    const before = current && backend.backup ? JSON.stringify(state) : null;
    const { result, dirty, backupSlot } = change(state);
    if (!dirty && current) return { state, result, attempts: attempt + 1 };
    state.rev++;
    if (await backend.write(state, current?.tag)) {
      if (before && backupSlot != null) await backend.backup(JSON.parse(before), backupSlot).catch(() => {});
      return { state, result, attempts: attempt + 1 };
    }
    await sleep(15 + Math.random() * 45 * Math.min(8, attempt + 1));
  }
  throw new GameError('busy', 'Too many people have their hands in the water. Try again.', 503);
}
