// Where the tank is pretending to be. Every place is somewhere real in Florida, painted in four
// layers: far (haze), mid (scenery), near (the ground and the two big things to hide behind)
// and front (out-of-focus shapes close to the glass). Colours are given for noon; the hour does the rest.
import { INK } from './art.js';

const H = 900, TAU = Math.PI * 2;
export const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t;
const parts = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hexOf = (v) => `#${v.map((n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a, b, t) => { const p = parts(a), q = parts(b); return hexOf(p.map((v, i) => lerp(v, q[i], t))); };
export const clear = (hex, a) => `rgba(${parts(hex).join(',')},${a})`;

// ---- The hour ----------------------------------------------------------
// `mul` dims, `sat` drains, `top`/`mid`/`low` stain the water, `all` stains everything else a little.
const HOURS = {
  day: { mul: [1, 1, 1], beamA: 1, glow: 0.3 },
  dawn: { mul: [0.95, 0.86, 0.9], top: ['#ffb38a', 0.62], mid: ['#6a6496', 0.36], low: ['#1c2145', 0.35], all: ['#7a4f62', 0.14], beam: '255,212,178', beamA: 1.05, glow: 0.45 },
  dusk: { mul: [0.76, 0.66, 0.74], top: ['#f5803c', 0.62], mid: ['#7c3b5e', 0.5], low: ['#1f1538', 0.45], all: ['#5c2f52', 0.2], beam: '255,176,112', beamA: 1.15, glow: 0.7 },
  night: { mul: [0.42, 0.53, 0.68], top: ['#1d4a78', 0.25], mid: ['#0b2140', 0.25], low: ['#040b18', 0.4], beam: '150,200,250', beamA: 0.6, glow: 1 },
  storm: { mul: [0.6, 0.62, 0.64], sat: 0.4, low: ['#0a1216', 0.4], beam: '215,230,230', beamA: 0.35, glow: 0.8 },
};
const kept = new Map();
export function paletteFor(id, light) {
  const key = `${id}/${light}`; if (kept.has(key)) return kept.get(key);
  const c = placeOf(id).day, g = HOURS[light];
  const hour = (hex, stain) => { let v = parts(hex); if (g.sat != null) { const m = (v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11); v = v.map((n) => lerp(m, n, g.sat)); } const out = hexOf(v.map((n, i) => n * g.mul[i])); return stain ? mix(out, ...stain) : out; };
  const tone = (hex) => hour(hex, g.all), water = [hour(c.water[0], g.top), hour(c.water[1], g.mid), hour(c.water[2], g.low)];
  const L = { light, tone, water, haze: hour(c.haze, g.mid), shape: hour(c.shape, g.low), deep: water[2], sand: c.sand.map(tone), rock: tone(c.rock), rockLit: tone(c.rockLit), beam: g.beam ?? c.beam, beamA: c.beamA * g.beamA, glow: g.glow };
  kept.set(key, L); return L;
}

// ---- Scissors and paint ------------------------------------------------
const down = (x, y0, y1, ...cs) => { const g = x.createLinearGradient(0, y0, 0, y1); cs.forEach((c, i) => g.addColorStop(i / (cs.length - 1), c)); return g; };
const fill = (x, d, color, dx = 0, dy = 0, s = 1) => { x.save(); x.translate(dx, dy); x.scale(s, s); x.fillStyle = color; x.fill(new Path2D(d)); x.restore(); };
/** An inked shape with light falling on the top of it and its own markings kept inside the lines. */
function solid(x, d, color, marks, lw = 4) {
  const p = typeof d === 'string' ? new Path2D(d) : d; x.save(); x.lineJoin = x.lineCap = 'round'; x.fillStyle = color; x.fill(p);
  x.save(); x.clip(p); marks?.(); x.restore();
  if (lw) { x.lineWidth = lw; x.strokeStyle = INK; x.stroke(p); } x.restore();
}
const poly = (pts) => { const p = new Path2D(); pts.forEach(([a, b], i) => (i ? p.lineTo(a, b) : p.moveTo(a, b))); p.closePath(); return p; };
/** A lump: a closed, slightly uneven outline round a centre. */
function lump(cx, cy, rx, ry, seed, n = 11, rough = 0.12) {
  const p = new Path2D(), at = (i) => { const a = (i % n) / n * TAU, r = 1 + (hash(`${seed}l${i % n}`) - 0.5) * rough * 2; return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]; };
  for (let i = 0; i < n; i++) { const [a, b] = at(i), [c, d] = at(i + 1); if (!i) { const [e, f] = at(n - 1); p.moveTo((e + a) / 2, (f + b) / 2); } p.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2); }
  p.closePath(); return p;
}
/** Forking arms, for coral and roots. Collected first so the ink can go down in one go. */
function fork(out, ax, ay, len, ang, wide, deep, seed, spread = 0.55) {
  const bx = ax + Math.cos(ang) * len, by = ay + Math.sin(ang) * len; out.push([ax, ay, bx, by, wide]);
  if (deep) for (let i = 0; i < 2 + (hash(`${seed}n`) > 0.6); i++) fork(out, bx, by, len * (0.66 + hash(`${seed}q${i}`) * 0.2), ang + (i - 0.5 - (hash(`${seed}a${i}`) - 0.5) * 0.5) * spread * 1.5, wide * 0.72, deep - 1, `${seed}${i}`, spread);
  return out;
}
function arms(x, list, color, ink = 7, lit) {
  x.save(); x.lineCap = 'round';
  const pass = (c, grow, dx = 0, dy = 0) => { x.strokeStyle = c; for (const [a, b, e, f, w] of list) { x.lineWidth = Math.max(1, w + grow); x.beginPath(); x.moveTo(a + dx, b + dy); x.lineTo(e + dx, f + dy); x.stroke(); } };
  if (ink) pass(INK, ink); pass(color, 0); if (lit) { x.globalAlpha = 0.55; x.strokeStyle = lit; for (const [a, b, e, f, w] of list) { x.lineWidth = w * 0.28; x.beginPath(); x.moveTo(a - w * 0.18, b - w * 0.1); x.lineTo(e - w * 0.18, f - w * 0.1); x.stroke(); } } x.restore();
}
function seaFan(x, cx, cy, r, color, seed, ink = true) {
  x.save(); x.translate(cx, cy); x.rotate((hash(`${seed}t`) - 0.5) * 0.3);
  const p = new Path2D(`M0,0C${-r * 0.2},${-r * 0.3} ${-r * 0.95},${-r * 0.3} ${-r * 0.86},${-r * 0.95}C${-r * 0.7},${-r * 1.42} ${-r * 0.2},${-r * 1.3} 0,${-r * 1.46}C${r * 0.25},${-r * 1.34} ${r * 0.74},${-r * 1.36} ${r * 0.86},${-r * 0.88}C${r * 0.92},${-r * 0.34} ${r * 0.2},${-r * 0.3} 0,0Z`);
  solid(x, p, color, () => { x.strokeStyle = mix(color, '#04121c', 0.38); x.lineWidth = r * 0.035; for (let i = -5; i <= 5; i++) { x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(i * r * 0.07, -r * 0.7, i * r * 0.2, -r * 1.5); x.stroke(); } x.lineWidth = r * 0.018; for (let q = 0.4; q < 1.5; q += 0.14) { x.beginPath(); x.arc(0, 0, r * q, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); } }, ink ? 3.6 : 0); x.restore();
}
function tubes(x, cx, cy, s, color, seed, n = 4) {
  for (let i = 0; i < n; i++) {
    const h = (70 + hash(`${seed}h${i}`) * 80) * s, w = (15 + hash(`${seed}w${i}`) * 7) * s, a = cx + (i - (n - 1) / 2) * w * 1.75, lean = (i - (n - 1) / 2) * 7 * s;
    solid(x, `M${a - w * 0.7},${cy}C${a - w},${cy - h * 0.5} ${a + lean - w},${cy - h * 0.7} ${a + lean - w},${cy - h}L${a + lean + w},${cy - h}C${a + lean + w},${cy - h * 0.7} ${a + w},${cy - h * 0.5} ${a + w * 0.7},${cy}Z`, color, () => { x.fillStyle = clear(mix(color, '#ffffff', 0.5), 0.35); x.fillRect(a + lean - w * 0.72, cy - h, w * 0.4, h); }, 3.4);
    x.beginPath(); x.ellipse(a + lean, cy - h, w, w * 0.42, 0, 0, TAU); x.fillStyle = mix(color, '#07151a', 0.7); x.fill(); x.lineWidth = 3.4; x.strokeStyle = INK; x.stroke();
  }
}
function brain(x, cx, cy, rx, ry, color, seed) {
  solid(x, `M${cx - rx},${cy}C${cx - rx * 1.06},${cy - ry * 1.32} ${cx + rx * 1.06},${cy - ry * 1.32} ${cx + rx},${cy}Z`, color, () => {
    x.strokeStyle = mix(color, '#07151a', 0.42); x.lineWidth = 4; for (let r = 0; r < 6; r++) { x.beginPath(); for (let i = -10; i <= 10; i++) { const a = cx + i / 10 * rx * 1.1, b = cy - ry * (0.02 + r * 0.19) + Math.sin(i * 1.5 + r * 2.4 + hash(seed) * 6) * ry * 0.075; if (i === -10) x.moveTo(a, b); else x.lineTo(a, b); } x.stroke(); }
    x.fillStyle = clear(mix(color, '#ffffff', 0.6), 0.28); x.beginPath(); x.ellipse(cx - rx * 0.25, cy - ry * 0.86, rx * 0.6, ry * 0.2, -0.1, 0, TAU); x.fill();
  });
}
function barrel(x, cx, cy, s, color) {
  solid(x, `M${cx - 34 * s},${cy}C${cx - 66 * s},${cy - 40 * s} ${cx - 62 * s},${cy - 92 * s} ${cx - 44 * s},${cy - 126 * s}L${cx + 44 * s},${cy - 126 * s}C${cx + 62 * s},${cy - 92 * s} ${cx + 66 * s},${cy - 40 * s} ${cx + 34 * s},${cy}Z`, color, () => { x.strokeStyle = mix(color, '#07151a', 0.4); x.lineWidth = 5 * s; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(cx + i * 10 * s, cy); x.quadraticCurveTo(cx + i * 21 * s, cy - 60 * s, cx + i * 13 * s, cy - 130 * s); x.stroke(); } x.fillStyle = clear(mix(color, '#ffffff', 0.5), 0.2); x.fillRect(cx - 54 * s, cy - 130 * s, 26 * s, 130 * s); });
  x.beginPath(); x.ellipse(cx, cy - 126 * s, 45 * s, 13 * s, 0, 0, TAU); x.fillStyle = mix(color, '#07151a', 0.72); x.fill(); x.lineWidth = 4; x.strokeStyle = INK; x.stroke();
}
/** Little pale cones, wherever nobody has scraped lately. */
const crust = (x, cx, cy, rx, ry, n, color, seed) => { for (let i = 0; i < n; i++) { const a = cx + (hash(`${seed}x${i}`) - 0.5) * 2 * rx, b = cy + (hash(`${seed}y${i}`) - 0.5) * 2 * ry, r = 3 + hash(`${seed}r${i}`) * 5; x.beginPath(); x.moveTo(a - r, b + r * 0.6); x.lineTo(a - r * 0.4, b - r * 0.7); x.lineTo(a + r * 0.4, b - r * 0.7); x.lineTo(a + r, b + r * 0.6); x.closePath(); x.fillStyle = color; x.fill(); x.lineWidth = 1.6; x.strokeStyle = 'rgba(7,21,26,.75)'; x.stroke(); } };
/** Limestone: rounded, pale on top, full of holes. */
function boulder(x, cx, cy, rx, ry, L, seed, holes = 5) {
  solid(x, lump(cx, cy, rx, ry, seed, 12, 0.1), down(x, cy - ry, cy + ry, L.rockLit, L.rock, mix(L.rock, INK, 0.45)), () => {
    x.fillStyle = clear(mix(L.rockLit, '#ffffff', 0.35), 0.4); x.beginPath(); x.ellipse(cx - rx * 0.15, cy - ry * 0.82, rx * 0.62, ry * 0.2, -0.06, 0, TAU); x.fill();
    for (let i = 0; i < holes; i++) { const a = cx + (hash(`${seed}hx${i}`) - 0.5) * rx * 1.4, b = cy + (hash(`${seed}hy${i}`) - 0.6) * ry * 1.1, r = 5 + hash(`${seed}hr${i}`) * 13; x.beginPath(); x.ellipse(a, b, r * 1.3, r, 0, 0, TAU); x.fillStyle = clear(mix(L.rock, INK, 0.72), 0.85); x.fill(); x.beginPath(); x.ellipse(a, b + r * 0.3, r * 1.2, r * 0.8, 0, 0.2, Math.PI - 0.2); x.strokeStyle = clear(L.rockLit, 0.5); x.lineWidth = 2; x.stroke(); }
  });
}
function blades(x, w, n, y, tall, color, seed, wide = 6) { x.strokeStyle = color; x.lineCap = 'round'; for (let i = 0; i < n; i++) { const a = hash(`${seed}${i}`) * w, h = tall * (0.5 + hash(`${seed}h${i}`) * 0.7), lean = (hash(`${seed}l${i}`) - 0.4) * tall * 0.4; x.lineWidth = wide * (0.6 + hash(`${seed}w${i}`) * 0.7); x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo(a, y - h * 0.6, a + lean, y - h); x.stroke(); } }

// Prop roots, on their knees as usual. From `top` down to `foot`.
function roots(x, at, top, foot, size, seed, ink, lit) {
  const list = []; for (let i = 0; i < 9; i++) { const o = (i - 4) * 36 * size, end = foot - 24 + hash(`${seed}e${i}`) * 60; list.push([at + o * 0.22, top - 30, at + o * 1.4, top + (foot - top) * 0.12, at + o * 2.05, top + (foot - top) * 0.45, at + o * (2 + hash(`${seed}o${i}`) * 0.35), end, (17 - Math.abs(i - 4) * 2) * size]); }
  const color = x.strokeStyle; x.lineCap = 'round';
  const pass = (c, grow) => { x.strokeStyle = c; for (const [a, b, c1, d1, c2, d2, e, f, w2] of list) { x.lineWidth = w2 * grow[0] + grow[1]; x.beginPath(); x.moveTo(a + (grow[2] ?? 0), b); x.bezierCurveTo(c1 + (grow[2] ?? 0), d1, c2 + (grow[2] ?? 0), d2, e + (grow[2] ?? 0), f); x.stroke(); } };
  if (ink) pass(INK, [1, 7]); pass(color, [1, 0]); if (lit) { x.save(); x.globalAlpha *= 0.5; pass(lit, [0.24, 0, -2.5 * size]); x.restore(); }
}
/** A cypress: straight up, then it remembers it's standing in water and flares. */
function cypress(x, at, wide, top, foot, color, seed, ink, lit) {
  const f = wide * 2.5, p = new Path2D(`M${at - wide * 0.5},${top - 10}C${at - wide * 0.55},${lerp(top, foot, 0.5)} ${at - wide * 0.8},${lerp(top, foot, 0.72)} ${at - f},${foot}L${at - f * 0.55},${foot - wide * 0.3}L${at - f * 0.3},${foot + 6}L${at},${foot - wide * 0.4}L${at + f * 0.35},${foot + 6}L${at + f * 0.6},${foot - wide * 0.3}L${at + f},${foot}C${at + wide * 0.8},${lerp(top, foot, 0.72)} ${at + wide * 0.55},${lerp(top, foot, 0.5)} ${at + wide * 0.5},${top - 10}Z`);
  const marks = () => { x.lineCap = 'round'; for (let i = -3; i <= 3; i++) { x.beginPath(); x.moveTo(at + i * wide * 0.14, top - 10); x.bezierCurveTo(at + i * wide * 0.15, lerp(top, foot, 0.55), at + i * wide * 0.24, lerp(top, foot, 0.74), at + i * f * 0.3, foot); x.lineWidth = wide * (0.03 + hash(`${seed}b${i}`) * 0.05); x.strokeStyle = lit ? (i < 0 ? clear(lit, 0.4) : clear(INK, 0.4)) : clear(INK, 0.16); x.stroke(); } };
  solid(x, p, color, marks, ink ? 4.5 : 0);
}
const pads = (x, w, top, n, color, seed) => { for (let i = 0; i < n; i++) { const a = hash(`${seed}p${i}`) * w, r = 26 + hash(`${seed}pr${i}`) * 44; x.strokeStyle = color; x.lineWidth = 3.4; x.beginPath(); x.moveTo(a, top + 8); x.bezierCurveTo(a + 18, top + 160, a - 34, top + 300, a + (hash(`${seed}ps${i}`) - 0.5) * 90, top + 420 + hash(`${seed}pl${i}`) * 300); x.stroke(); x.fillStyle = color; x.beginPath(); x.ellipse(a, top + 5, r, 9 + r * 0.07, 0, 0, TAU); x.fill(); } };
function piling(x, at, wide, top, foot, color, seed, ink, L) {
  solid(x, poly([[at - wide / 2, top - 10], [at + wide / 2, top - 10], [at + wide * 0.54, foot], [at - wide * 0.54, foot]]), color, () => {
    x.fillStyle = clear(mix(L.haze, '#ffffff', 0.3), ink ? 0.22 : 0.1); x.fillRect(at - wide * 0.44, top - 10, wide * 0.16, foot - top + 10); x.fillStyle = clear(INK, 0.3); x.fillRect(at + wide * 0.2, top - 10, wide * 0.4, foot - top + 10);
    if (ink) { x.fillStyle = clear(L.tone('#3f5a38'), 0.7); x.beginPath(); x.moveTo(at - wide, foot); for (let i = 0; i <= 8; i++) x.lineTo(at - wide / 2 + i / 8 * wide, foot - 190 - hash(`${seed}g${i}`) * 90); x.lineTo(at + wide, foot); x.fill(); }
  }, ink ? 4.5 : 0);
}
/** A freighter that has retired early. Local units: about 900 long, keel on 0. */
const SHIP = 'M-470,-60L-438,-214L-300,-196L-296,-268L-150,-262L-150,-372L-20,-368L-14,-256L70,-252L70,-176L330,-168L420,-206L392,-40C300,10 -380,16 -470,-60Z';
function ship(x, at, y, s, color, dark, tilt) {
  x.save(); x.translate(at, y); x.rotate(tilt); x.scale(s, s); x.strokeStyle = color; x.lineCap = 'round'; x.lineWidth = 11;
  x.beginPath(); x.moveTo(-86, -366); x.lineTo(-92, -560); x.moveTo(-140, -500); x.lineTo(-46, -504); x.moveTo(210, -170); x.lineTo(204, -420); x.lineTo(330, -250); x.stroke(); x.lineWidth = 3; x.beginPath(); x.moveTo(-92, -556); x.lineTo(-296, -268); x.moveTo(-92, -556); x.lineTo(204, -420); x.moveTo(204, -420); x.lineTo(76, -176); x.stroke();
  fill(x, SHIP, color); fill(x, 'M-120,-372L-116,-430L-52,-428L-50,-370Z', color);
  x.fillStyle = dark; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(-390 + i * 88, -118, 11, 0, TAU); x.fill(); } for (let i = 0; i < 4; i++) x.fillRect(-136 + i * 30, -346, 19, 24); for (let i = 0; i < 3; i++) x.fillRect(-278 + i * 40, -244, 24, 26);
  x.beginPath(); x.moveTo(130, -20); x.lineTo(160, -128); x.lineTo(214, -112); x.lineTo(250, -138); x.lineTo(262, -30); x.closePath(); x.fill(); x.restore();
}

// ---- The places --------------------------------------------------------
// A painter gets { x: brush, w: width, top: the waterline, L: colours }. Near ones also get R, which moves the right-hand end into place.
export const PLACES = [
  {
    id: 'mangrove', label: 'Mangroves', where: 'Tampa Bay', about: 'Roots, tannin, and somebody’s lost bobber.',
    motes: { count: 21, sink: 4, color: '#edb665', leafEvery: 10 },
    day: { water: ['#3f9a86', '#175c5f', '#0a2b35'], haze: '#23706e', shape: '#0f464c', sand: ['#6b6049', '#544a3a', '#29251f'], rock: '#38483f', rockLit: '#6d8066', beam: '214,250,200', beamA: 0.3 },
    school: ['#0e4249', 22], grass: ['#1f6a4b', '#2f8557', 74],
    far({ x, w, top, L }) {
      x.strokeStyle = mix(L.shape, L.haze, 0.62); for (let i = 0; i < 6; i++) roots(x, w * (0.06 + i * 0.18), top, top + 330 + hash(`mf${i}`) * 170, 0.62, `mf${i}`);
      canopy(x, w, top, mix(L.shape, L.haze, 0.35), 46, 'mc');
    },
    mid({ x, w, top, L }) {
      x.strokeStyle = mix(L.shape, L.haze, 0.18); roots(x, w * 0.4, top, 730, 0.95, 'm1', false, L.haze); x.strokeStyle = L.shape; roots(x, w * 0.72, top, 740, 1.2, 'm2', false, L.haze);
      canopy(x, w, top, L.shape, 26, 'md'); blades(x, w, 60, 760, 110, mix(L.shape, L.haze, 0.2), 'mb');
    },
    near({ x, w, R, top, L }) {
      x.strokeStyle = L.tone('#6e4a38'); roots(x, 26, top, 770, 1.15, 'mn1', true, L.tone('#c08a63')); x.strokeStyle = L.tone('#5f4133'); roots(x, w - 10, top, 776, 1.3, 'mn2', true, L.tone('#b07d5a'));
      boulder(x, 96, 742, 118, 74, L, 'mo'); crust(x, 96, 700, 84, 28, 26, L.tone('#d8d2bd'), 'moy'); boulder(x, 1512 + R, 752, 122, 82, L, 'mp'); crust(x, 1512 + R, 706, 84, 30, 28, L.tone('#d8d2bd'), 'mpy');
    },
    front({ x, w }) { x.strokeStyle = '#000'; roots(x, -120, -60, 900, 1.3, 'mx'); roots(x, w + 130, -60, 900, 1.35, 'my'); },
  },
  {
    id: 'spring', label: 'Spring', where: 'Weeki Wachee', about: 'Seventy-four degrees all year. No mermaids on duty.',
    motes: { count: 13, sink: 0, kind: 'sparkle' },
    day: { water: ['#74d3dc', '#2489a8', '#0c4562'], haze: '#3a9dbb', shape: '#1b6782', sand: ['#a8a98f', '#83887a', '#3d4a4c'], rock: '#5c6f70', rockLit: '#a3b5aa', beam: '225,252,255', beamA: 0.42 },
    school: ['#1b6782', 14], grass: ['#2f7d52', '#4da063', 96], vent: true,
    far({ x, w, L }) {
      const c = mix(L.shape, L.haze, 0.5); x.fillStyle = c;
      for (const [s, d] of [[0, 1], [w, -1]]) { x.beginPath(); x.moveTo(s, -20); let px = s + d * w * 0.17, py = -20; x.lineTo(px, py); for (let i = 1; i <= 8; i++) { const nx = s + d * (w * (0.17 + i * 0.012) + (i % 2 ? 52 : -8) * hash(`sf${i}${d}`)), ny = -20 + i * 112; x.quadraticCurveTo(px + d * 34, (py + ny) / 2, nx, ny); px = nx; py = ny; } x.lineTo(s, 900); x.fill(); }
      x.strokeStyle = c; x.lineCap = 'round'; x.lineWidth = 26; x.beginPath(); x.moveTo(w * 0.62, 720); x.lineTo(w * 0.86, 520); x.moveTo(w * 0.77, 596); x.lineTo(w * 0.77, 500); x.stroke();
    },
    mid({ x, w, L }) {
      const c = w * 0.5, stone = mix(L.shape, L.haze, 0.25);
      x.fillStyle = down(x, 430, 760, mix(L.haze, '#ffffff', 0.12), stone, mix(L.shape, L.deep, 0.4)); x.fill(new Path2D(`M${c - 400},790C${c - 390},640 ${c - 330},610 ${c - 290},560C${c - 250},470 ${c - 120},430 ${c - 10},446C${c + 120},420 ${c + 240},476 ${c + 280},560C${c + 330},600 ${c + 400},640 ${c + 420},790Z`));
      x.fillStyle = clear('#ffffff', 0.1); for (const [a, b, e] of [[-170, 500, 120], [40, 478, 150], [210, 560, 70], [-300, 628, 60]]) { x.beginPath(); x.ellipse(c + a, b, e, 9, 0.02, 0, TAU); x.fill(); }
      const g = x.createRadialGradient(c - 5, 690, 8, c - 5, 670, 190); g.addColorStop(0, mix(L.water[0], '#ffffff', 0.35)); g.addColorStop(0.35, L.water[0]); g.addColorStop(0.75, L.water[1]); g.addColorStop(1, mix(L.deep, INK, 0.45));
      x.fillStyle = g; x.fill(new Path2D(`M${c - 190},770C${c - 220},640 ${c - 130},560 ${c - 10},556C${c + 120},552 ${c + 190},640 ${c + 176},770Z`));
      blades(x, w, 80, 764, 120, mix(L.tone('#2c6f55'), L.haze, 0.35), 'sb', 7);
    },
    near({ x, R, L }) {
      boulder(x, 30, 690, 116, 128, L, 's1', 6); boulder(x, 150, 752, 92, 60, L, 's2', 4); boulder(x, -10, 590, 78, 60, L, 's3', 2);
      boulder(x, 1570 + R, 676, 122, 140, L, 's4', 7); boulder(x, 1448 + R, 754, 88, 58, L, 's5', 4);
    },
    front({ x, w }) { x.fillStyle = '#000'; x.fill(lump(-20, 940, 210, 150, 'sx')); x.fill(lump(w + 10, 930, 240, 170, 'sy')); },
  },
  {
    id: 'keys', label: 'Coral reef', where: 'Key Largo', about: 'The good neighborhood. Everything here is either beautiful or poisonous.',
    motes: { count: 26, sink: 0, kind: 'plankton' },
    day: { water: ['#4fb9dd', '#1b6dac', '#0c2f66'], haze: '#2c80bd', shape: '#174f8a', sand: ['#a3917c', '#7d7068', '#35374a'], rock: '#4c4a63', rockLit: '#8c809a', beam: '220,246,255', beamA: 0.34 },
    school: ['#ffd25e', 26], grass: ['#7d4f9c', '#a3659f', 40],
    far({ x, w, L }) { ridge(x, w, 600, 56, 'k1', mix(L.shape, L.haze, 0.72)); ridge(x, w, 660, 46, 'k2', mix(L.shape, L.haze, 0.45)); },
    mid({ x, w, L }) {
      const dim = (hex, t = 0.5) => mix(L.tone(hex), L.haze, t); ridge(x, w, 704, 44, 'k3', mix(L.shape, L.haze, 0.12));
      for (let i = 0; i < 9; i++) { const a = w * (0.08 + i * 0.105) + (hash(`kx${i}`) - 0.5) * 50, y = 742, t = i % 5; if (t === 0) arms(x, fork([], a, y, 62, -Math.PI / 2, 24, 3, `ka${i}`, 0.6), dim('#c98a54'), 0); else if (t === 1) seaFan(x, a, y, 74, dim('#9b5bb0'), `kf${i}`, false); else if (t === 2) { x.fillStyle = dim('#6fa06a'); x.beginPath(); x.ellipse(a, y, 78, 74, 0, 0, TAU); x.fill(); } else if (t === 3) arms(x, fork([], a, y, 74, -Math.PI / 2, 11, 3, `kw${i}`, 0.42), dim('#d6627f'), 0); else { x.fillStyle = dim('#b0573f'); x.fill(new Path2D(`M${a - 34},${y}C${a - 70},${y - 50} ${a - 60},${y - 100} ${a - 44},${y - 130}L${a + 44},${y - 130}C${a + 60},${y - 100} ${a + 70},${y - 50} ${a + 34},${y}Z`)); x.fillStyle = dim('#5a2b26'); x.beginPath(); x.ellipse(a, y - 130, 44, 13, 0, 0, TAU); x.fill(); } }
    },
    near({ x, R, L }) {
      const t = L.tone;
      seaFan(x, 176, 716, 92, t('#a35bc4'), 'kn1'); arms(x, fork([], 34, 640, 70, -Math.PI / 2 + 0.1, 30, 3, 'kn2', 0.62), t('#d99a4e'), 8, t('#ffe0a0'));
      boulder(x, 60, 722, 150, 96, L, 'kr1', 4); brain(x, 150, 742, 78, 66, t('#7fae5d'), 'kb1'); tubes(x, 22, 716, 0.95, t('#e8c13f'), 'kt1', 3);
      arms(x, fork([], 1420 + R, 740, 62, -Math.PI / 2 - 0.1, 9, 3, 'kn4', 0.4), t('#e0567c'), 6); barrel(x, 1570 + R, 640, 0.95, t('#b5533c')); boulder(x, 1548 + R, 726, 142, 92, L, 'kr2', 4); brain(x, 1462 + R, 750, 66, 56, t('#c77f4a'), 'kb2'); tubes(x, 1584 + R, 742, 0.72, t('#c77ad6'), 'kt2', 3);
    },
    front({ x, w }) { x.strokeStyle = '#000'; arms(x, fork([], -20, 940, 92, -Math.PI / 2 + 0.35, 50, 3, 'kx1', 0.6), '#000', 0); arms(x, fork([], w + 10, 940, 104, -Math.PI / 2 - 0.4, 54, 3, 'kx2', 0.6), '#000', 0); },
  },
  {
    id: 'wreck', label: 'Shipwreck', where: 'off Pensacola', about: 'Sunk on purpose, for the fish. The fish were not consulted.',
    motes: { count: 22, sink: 6, color: '#c9e0d8' },
    day: { water: ['#4a93a0', '#1c5468', '#091f2e'], haze: '#2a6c80', shape: '#0f3a4a', sand: ['#77705c', '#5b574b', '#26292b'], rock: '#53413a', rockLit: '#a06a4a', beam: '205,240,245', beamA: 0.26 },
    school: ['#0f3a4a', 30], grass: ['#355f58', '#4a7a68', 22], vent: true,
    far({ x, w, L }) { ship(x, w * 0.55, 742, Math.min(1.12, w / 1240), mix(L.shape, L.haze, 0.52), mix(L.shape, L.haze, 0.05), -0.055); ridge(x, w, 716, 20, 'w1', mix(L.shape, L.haze, 0.3)); },
    mid({ x, w, L }) {
      const c = L.shape; x.strokeStyle = c; x.lineCap = 'round'; // ribs of something older
      for (let i = 0; i < 7; i++) { const a = w * 0.3 + i * 62, h = 210 - Math.abs(i - 3) * 26; x.lineWidth = 17; x.beginPath(); x.moveTo(a, 770); x.bezierCurveTo(a - 34, 770 - h * 0.5, a - 26, 770 - h * 0.9, a + 16, 770 - h); x.stroke(); }
      x.lineWidth = 22; x.beginPath(); x.moveTo(w * 0.27, 748); x.lineTo(w * 0.3 + 420, 736); x.stroke(); ridge(x, w, 738, 14, 'w2', c);
    },
    near({ x, R, L }) {
      const t = L.tone, rust = down(x, 480, 790, L.rockLit, L.rock, mix(L.rock, INK, 0.4));
      solid(x, poly([[-30, 800], [-30, 474], [60, 486], [168, 560], [214, 660], [250, 790]]), rust, () => {
        x.strokeStyle = clear(INK, 0.45); x.lineWidth = 3; for (const y of [560, 640, 716]) { x.beginPath(); x.moveTo(-30, y); x.lineTo(260, y + 14); x.stroke(); } x.fillStyle = clear(INK, 0.5); for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(-20 + i * 10.4, 551 + (i % 3) * 78 + i * 0.4, 2.4, 0, TAU); x.fill(); }
        x.fillStyle = clear(t('#2f5a4a'), 0.55); for (let i = 0; i < 8; i++) { x.beginPath(); x.ellipse(-10 + i * 34, 484 + i * 24, 26, 30 + hash(`wg${i}`) * 34, 0, 0, TAU); x.fill(); }
      }, 5);
      for (const [a, b, r] of [[52, 604, 30], [142, 680, 25]]) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fillStyle = INK; x.fill(); x.lineWidth = 9; x.strokeStyle = t('#8f7a55'); x.stroke(); x.lineWidth = 3; x.strokeStyle = INK; x.beginPath(); x.arc(a, b, r + 5.5, 0, TAU); x.stroke(); }
      crust(x, 96, 744, 110, 18, 20, t('#cfcab4'), 'wc'); tubes(x, 214, 784, 0.7, t('#d98a3f'), 'wt', 3);
      // The boiler, which outlived the ship
      solid(x, new Path2D(`M${1390 + R},800L${1390 + R},672C${1392 + R},610 ${1440 + R},588 ${1500 + R},588L${1640 + R},588L${1640 + R},800Z`), rust, () => { x.strokeStyle = clear(INK, 0.5); x.lineWidth = 5; for (const a of [1470, 1552]) { x.beginPath(); x.moveTo(a + R, 580); x.lineTo(a + R, 800); x.stroke(); } x.fillStyle = clear('#ffffff', 0.09); x.fillRect(1380 + R, 602, 260, 22); }, 5);
      x.beginPath(); x.arc(1512 + R, 700, 40, 0, TAU); x.fillStyle = INK; x.fill(); x.lineWidth = 8; x.strokeStyle = L.rockLit; x.stroke(); crust(x, 1510 + R, 748, 110, 14, 20, t('#cfcab4'), 'wd'); seaFan(x, 1400 + R, 776, 56, t('#a34f6a'), 'wf');
    },
    front({ x, w }) { x.strokeStyle = '#000'; x.lineCap = 'round'; x.lineWidth = 42; x.beginPath(); x.moveTo(-40, 420); x.quadraticCurveTo(40, 720, 230, 930); x.moveTo(w + 30, 500); x.lineTo(w - 170, 930); x.stroke(); x.lineWidth = 11; x.beginPath(); x.moveTo(-10, -20); x.quadraticCurveTo(120, 130, 340, -20); x.stroke(); },
  },
  {
    id: 'swamp', label: 'Cypress swamp', where: 'Big Cypress', about: 'The water is tea. Do not drink the tea.',
    motes: { count: 12, sink: 5, leafEvery: 1 },
    day: { water: ['#d09a3a', '#6f4c1f', '#1f1710'], haze: '#8a6226', shape: '#3a2814', sand: ['#4d3d28', '#3a2f21', '#1b1712'], rock: '#241a11', rockLit: '#6a4a27', beam: '255,222,140', beamA: 0.34 },
    school: ['#3a2814', 12], grass: ['#4f5a24', '#6c7430', 44],
    far({ x, w, top, L }) { for (let i = 0; i < 11; i++) cypress(x, w * (0.02 + i * 0.098) + (hash(`cf${i}`) - 0.5) * 40, 30 + hash(`cw${i}`) * 18, top, 780, mix(L.shape, L.haze, 0.78 - (i % 3) * 0.16), `cf${i}`); },
    mid({ x, w, top, L }) {
      cypress(x, w * 0.31, 76, top, 760, mix(L.shape, L.haze, 0.2), 'c1'); cypress(x, w * 0.66, 92, top, 764, L.shape, 'c2'); pads(x, w, top, 12, mix(L.shape, INK, 0.2), 'cp');
      x.fillStyle = L.shape; for (let i = 0; i < 9; i++) knee(x, w * (0.05 + hash(`ck${i}`) * 0.9), 764, 14 + hash(`cb${i}`) * 14, 50 + hash(`ch${i}`) * 90);
    },
    near({ x, w, R, top, L }) {
      cypress(x, -6, 96, top, 776, down(x, top, 790, L.rockLit, L.rock, L.rock), 'cn', true, L.rockLit);
      solid(x, `M120,770C200,742 300,722 372,716C390,724 392,752 380,762C300,772 200,796 124,806Z`, down(x, 716, 800, L.rockLit, L.rock), () => { x.strokeStyle = clear(INK, 0.4); x.lineWidth = 3; for (const y of [0, 14, 28]) { x.beginPath(); x.moveTo(120, 778 + y); x.quadraticCurveTo(250, 742 + y, 384, 728 + y); x.stroke(); } x.fillStyle = L.tone('#5f7a34'); for (let i = 0; i < 7; i++) { x.beginPath(); x.ellipse(150 + i * 32, 764 - i * 7, 20, 8, -0.2, 0, TAU); x.fill(); } });
      for (const [a, b, h] of [[1400, 22, 90], [1452, 30, 170], [1500, 26, 120]]) solid(x, kneePath(a + R, 790, b, h), down(x, 790 - h, 790, L.rockLit, L.rock), null, 4.5);
      cypress(x, w - 2, 110, top, 786, down(x, top, 790, L.rockLit, L.rock, L.rock), 'cm', true, L.rockLit);
    },
    front({ x, w, top }) { pads(x, w, top - 4, 7, '#000', 'cx'); x.fillStyle = '#000'; knee(x, 40, 940, 60, 380); knee(x, w - 70, 940, 70, 430); },
  },
  {
    id: 'pier', label: 'Under the pier', where: 'Clearwater', about: 'Rent is free. Things fall from above. Mostly bait.',
    motes: { count: 19, sink: 10, color: '#f8dda3' },
    day: { water: ['#6cc0ae', '#24747a', '#0b2f3c'], haze: '#358a8b', shape: '#12484f', sand: ['#b09a74', '#8a7a60', '#3a3832'], rock: '#4b5552', rockLit: '#8a978a', beam: '255,250,215', beamA: 0.5 },
    school: ['#d7efe2', 24], grass: ['#2f6b4d', '#458258', 16], slats: true,
    far({ x, w, top, L }) { for (let r = 0; r < 3; r++) for (let i = 0; i < 9 - r; i++) piling(x, w * (0.04 + r * 0.03 + i * (0.118 + r * 0.012)), 17 + r * 7, top, 790, mix(L.shape, L.haze, 0.8 - r * 0.2), `pf${r}${i}`, false, L); deck(x, w, top, 30, mix(L.shape, INK, 0.2)); },
    mid({ x, w, top, L }) {
      const c = mix(L.shape, INK, 0.12); x.strokeStyle = c; x.lineWidth = 17; for (const a of [0.3, 0.64]) { x.beginPath(); x.moveTo(w * a - 90, top + 120); x.lineTo(w * a + 110, 610); x.moveTo(w * a + 110, top + 120); x.lineTo(w * a - 90, 610); x.stroke(); piling(x, w * a - 90, 48, top, 760, c, `pm${a}`, false, L); piling(x, w * a + 110, 48, top, 764, c, `pn${a}`, false, L); }
      ridge(x, w, 742, 10, 'p2', mix(L.shape, L.haze, 0.2));
    },
    near({ x, R, top, L }) {
      const t = L.tone, wood = t('#6d5a48');
      piling(x, 74, 92, top, 786, wood, 'p1', true, L); crust(x, 74, 560, 40, 190, 64, t('#ded8c4'), 'pc1'); boulder(x, 178, 768, 76, 46, L, 'pr', 3); boulder(x, 8, 776, 66, 50, L, 'pq', 2);
      piling(x, 1540 + R, 100, top, 790, wood, 'p3', true, L); crust(x, 1540 + R, 570, 44, 190, 66, t('#ded8c4'), 'pc2');
      // A crab trap nobody came back for
      solid(x, poly([[1376 + R, 800], [1370 + R, 706], [1486 + R, 700], [1494 + R, 800]]), clear(t('#c9a13a'), 0.16), () => { x.strokeStyle = t('#e0b84a'); x.lineWidth = 3; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(1372 + i * 15 + R, 696); x.lineTo(1376 + i * 15 + R, 804); x.moveTo(1366 + R, 710 + i * 13); x.lineTo(1498 + R, 706 + i * 13); x.stroke(); } }, 5);
    },
    front({ x, w, top }) { x.fillStyle = '#000'; x.fillRect(-40, top - 20, 130, 960); x.fillRect(w - 80, top - 20, 150, 960); },
  },
];
function canopy(x, w, top, color, deep, seed) { x.fillStyle = color; x.beginPath(); x.moveTo(-10, top - 20); for (let a = -10; a <= w + 40; a += 34) x.quadraticCurveTo(a + 17, top + deep * (0.7 + hash(`${seed}${a}`) * 1.3), a + 34, top + deep * 0.35 * hash(`${seed}q${a}`)); x.lineTo(w + 40, top - 20); x.fill(); }
function ridge(x, w, y, amp, seed, color) { x.fillStyle = color; x.beginPath(); x.moveTo(-10, H + 10); x.lineTo(-10, y); let i = 0; for (let a = -10; a < w + 60; i++) { const step = 70 + hash(`${seed}s${i}`) * 110; x.quadraticCurveTo(a + step * 0.5, y - amp * (0.4 + hash(`${seed}${i}`) * 1.5), a + step, y + (hash(`${seed}b${i}`) - 0.5) * amp * 0.6); a += step; } x.lineTo(w + 260, H + 10); x.fill(); }
const kneePath = (a, y, b, h) => new Path2D(`M${a - b * 1.6},${y}C${a - b * 0.8},${y - 26} ${a - b * 0.7},${y - h * 0.9} ${a - b * 0.1},${y - h}C${a + b * 0.6},${y - h * 0.96} ${a + b * 0.7},${y - 30} ${a + b * 1.6},${y}Z`);
const knee = (x, a, y, b, h) => x.fill(kneePath(a, y, b, h));
function deck(x, w, top, deep, color) { x.fillStyle = color; for (let a = -20; a < w + 60; a += 62) x.fillRect(a, top - 10, 50, deep); x.fillRect(-20, top - 10, w + 80, deep * 0.5); }

/** The whole view, flat, for a small picture or the back of a postcard. `sand` is where the ground starts, in pixels down. */
export function paintView(x, w, h, id, light, { sand = h * 0.82, near = true } = {}) {
  const p = placeOf(id), L = paletteFor(p.id, light), s = sand / 742, W = w / s, b = { x, w: W, top: 0, L, R: W - 1600 };
  x.save(); x.beginPath(); x.rect(0, 0, w, h); x.clip(); x.scale(s, s);
  x.fillStyle = down(x, 0, 800, L.water[0], mix(L.water[0], L.water[1], 0.8), L.water[1], L.water[2]); x.fillRect(0, 0, W, h / s);
  const sun = x.createRadialGradient(W * 0.46, -90, 20, W * 0.46, -40, 640); sun.addColorStop(0, `rgba(${L.beam},${(L.beamA * 1.5).toFixed(3)})`); sun.addColorStop(1, `rgba(${L.beam},0)`); x.fillStyle = sun; x.fillRect(0, 0, W, 700);
  p.far(b); x.fillStyle = down(x, 420, 800, clear(L.haze, 0), clear(L.haze, 0.5)); x.fillRect(0, 420, W, 400); p.mid(b);
  const ground = (y, a, c) => { x.beginPath(); x.moveTo(-10, h / s + 10); x.lineTo(-10, y); for (let i = 0; i <= W + 20; i += 20) x.lineTo(i, y + Math.sin(i / 120 + y) * a); x.lineTo(W + 20, h / s + 10); x.fillStyle = c; x.fill(); };
  ground(716, 8, down(x, 706, 800, mix(L.sand[0], L.haze, 0.35), L.sand[0])); if (near) p.near(b); ground(762, 7, down(x, 755, 900, L.sand[0], L.sand[1], L.sand[2])); x.restore();
}
export const placeOf = (id) => PLACES.find((p) => p.id === id) ?? PLACES[0];
