import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, paletteFor, placeOf } from '../public/js/places.js';

test('every place has its words, its painters and a full set of colours at every hour', () => {
  assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length);
  const color = /^#[0-9a-f]{6}$/;
  for (const p of PLACES) {
    for (const k of ['label', 'where', 'about']) assert.ok(p[k]?.length > 2 && !/[—–]/.test(p[k]), `${p.id} ${k}`);
    for (const k of ['far', 'mid', 'near', 'front']) assert.equal(typeof p[k], 'function', `${p.id} ${k}`);
    for (const light of ['day', 'dawn', 'dusk', 'night', 'storm']) {
      const L = paletteFor(p.id, light);
      for (const c of [...L.water, ...L.sand, L.haze, L.shape, L.deep, L.rock, L.rockLit, L.tone('#ff8800')]) assert.match(c, color, `${p.id} ${light}`);
      assert.match(L.beam, /^\d+,\d+,\d+$/); assert.ok(L.beamA > 0 && L.beamA < 1 && L.glow > 0);
    }
  }
});
test('a view this version has never heard of falls back to the first one', () => {
  for (const id of [null, undefined, '', 'atlantis', '__proto__']) assert.equal(placeOf(id), PLACES[0]);
});
