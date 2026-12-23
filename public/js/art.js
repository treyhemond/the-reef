// Everything alive (or recently so) is drawn here, as cut paper with an ink line.
// Creatures face right, centred on 0,0, with a body roughly 100 units long.
import { COLORS, PARTS, bodyOf } from './shared/parts.js';

export const INK = '#24122b';
const TAU = Math.PI * 2;

export function shade(hex, amt) { // amt -1..1: toward ink or toward cream
  const to = amt < 0 ? [36, 18, 43] : [255, 247, 220];
  const n = parseInt(hex.slice(1), 16), k = Math.abs(amt);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (to[i] - v) * k));
  return `rgb(${ch.join(',')})`;
}

function shape(ctx, path, fill, lw = 3.4) {
  if (typeof path === 'string') path = new Path2D(path);
  if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
  if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(path); }
}
function line(ctx, d, color = INK, lw = 3.4) {
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke(new Path2D(d));
}
const dot = (ctx, x, y, r, fill, lw = 0) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); shape(ctx, p, fill, lw); };
const tube = (ctx, d, color, w) => { line(ctx, d, INK, w + 6); line(ctx, d, color, w); };

// Anchors: eye, mouth, top (hats and horns), tail [x, y, angle], side (fins), belly [x, y, half-width].
const BODIES = {
  fish: { d: 'M50,0C47,-24 16,-34 -12,-24C-28,-18 -40,-8 -46,0C-40,9 -28,19 -12,25C14,34 47,24 50,0Z', eye: [25, -8, 9], mouth: [43, 7], top: [0, -27], tail: [-42, 0, 0], side: [-2, 8], belly: [0, 24, 20] },
  eel: { d: 'M80,-3C78,-17 58,-18 38,-11C14,-3 -8,-19 -34,-14C-54,-10 -68,-4 -82,2C-66,9 -52,11 -34,8C-10,4 14,18 38,13C60,9 80,12 80,-3Z', eye: [62, -6, 7], mouth: [74, 4], top: [40, -12], tail: [-78, 2, 0], side: [24, 6], belly: [0, 8, 34] },
  puffer: { d: 'M42,2C42,-26 22,-40 0,-40C-24,-40 -40,-24 -40,0C-40,24 -22,40 2,40C26,40 42,28 42,2Z', eye: [18, -12, 11], mouth: [37, 8], top: [-2, -40], tail: [-37, 0, 0], side: [-6, 10], belly: [0, 38, 20] },
  ray: { d: 'M54,2C40,-10 22,-20 6,-44C-2,-34 -22,-12 -50,0C-30,8 -14,16 0,32C16,20 40,14 54,2Z', eye: [28, -5, 7], mouth: [46, 6], top: [4, -38], tail: [-46, 0, 0], side: [-4, 8], belly: [2, 26, 14] },
  jelly: { d: 'M-42,8C-46,-50 46,-50 42,8C36,17 28,6 21,12C14,19 7,6 0,12C-7,19 -14,6 -21,12C-28,18 -36,16 -42,8Z', eye: [14, -12, 9], mouth: [16, 2], top: [0, -35], tail: [0, 14, -90], side: [-20, -4], belly: [0, 12, 28], upright: true },
  crab: { d: 'M-46,-4C-46,-30 -24,-34 0,-34C26,-34 46,-30 46,-4C46,16 26,26 0,26C-26,26 -46,16 -46,-4Z', eye: [16, -12, 9], mouth: [18, 8], top: [-2, -34], tail: [-44, 2, 0], side: [-14, 2], belly: [0, 22, 32] },
  shrimp: { d: 'M50,-12C40,-38 -4,-44 -30,-22C-50,-4 -48,24 -30,40C-28,26 -22,16 -8,10C10,4 34,10 46,2C52,-2 52,-8 50,-12Z', eye: [31, -14, 7], mouth: [46, -1], top: [2, -36], tail: [-32, 36, -65], side: [2, 0], belly: [14, 6, 18] },
  seahorse: { d: 'M50,-37C38,-40 32,-42 26,-46C10,-58 -14,-50 -14,-30C-14,-14 -28,-2 -20,18C-14,34 0,38 0,56C10,46 26,28 22,8C20,-6 12,-12 18,-20C26,-24 38,-26 50,-28Z', eye: [12, -34, 8], mouth: [48, -32], top: [2, -51], tail: [2, 50, -90], side: [-14, 2], belly: [4, 34, 8], upright: true },
  boxfish: { d: 'M-34,-32L32,-32C40,-32 44,-28 44,-20L44,20C44,28 40,32 32,32L-34,32C-40,32 -44,28 -44,20L-44,-20C-44,-28 -40,-32 -34,-32Z', eye: [22, -10, 9], mouth: [40, 8], top: [-6, -32], tail: [-42, 0, 0], side: [-8, 8], belly: [0, 31, 28] },
  squid: { d: 'M-66,0C-34,-22 0,-28 28,-22C44,-18 52,-10 52,0C52,10 44,18 28,22C0,28 -34,22 -66,0Z', eye: [28, -5, 9], mouth: [45, 7], top: [-6, -25], tail: [-60, 0, 0], side: [-20, 4], belly: [16, 22, 20] },
  snail: { d: 'M-58,36C-48,24 -28,26 -4,26C18,26 22,10 26,-12C30,-26 54,-24 54,-4C54,20 50,36 36,36Z', eye: [40, -12, 7], mouth: [49, 1], top: [-14, -34], tail: [-52, 34, 0], side: [8, 22], belly: [-6, 35, 26] },
  grouper: { d: 'M56,12C58,-6 44,-16 30,-24C10,-46 -24,-40 -42,-12L-50,0C-42,16 -22,36 8,36C34,36 54,30 56,12Z', eye: [28, -11, 8], mouth: [51, 12], top: [-6, -39], tail: [-46, 0, 0], side: [-6, 10], belly: [2, 34, 20] },
};

const TAILS = {
  fan: (c, a, b) => { shape(c, 'M4,0C-10,-10 -22,-26 -36,-26C-42,-10 -42,10 -36,26C-22,26 -10,10 4,0Z', a); line(c, 'M-10,-3L-33,-14M-11,0L-37,0M-10,3L-33,14', b, 2.6); },
  fork: (c, a) => shape(c, 'M5,0C-8,-7 -20,-28 -42,-34C-36,-18 -30,-8 -26,0C-30,8 -36,18 -42,34C-20,28 -8,7 5,0Z', a),
  ribbon: (c, a, b) => { tube(c, 'M2,-4C-16,-16 -22,4 -38,-8C-46,-14 -50,-10 -56,-14', a, 5); tube(c, 'M2,4C-14,16 -24,0 -40,12C-48,18 -52,14 -58,18', b, 5); },
  paddle: (c, a) => shape(c, 'M4,-5C-8,-6 -14,-18 -30,-18C-46,-18 -48,18 -30,18C-14,18 -8,6 4,5Z', a),
  spike: (c, a, b) => { shape(c, 'M5,-9L-46,0L5,9Z', a); shape(c, 'M-22,-5L-30,-16L-34,-3ZM-22,5L-30,16L-34,3Z', b, 3); },
  stub: (c, a) => shape(c, 'M5,-9C-10,-13 -17,-7 -17,0C-17,7 -10,13 5,9Z', a),
  propeller: (c, a, b) => { tube(c, 'M4,0L-18,0', b, 5); shape(c, 'M-18,-2C-32,-10 -28,-34 -18,-32C-8,-30 -12,-10 -18,-2ZM-18,2C-4,10 -8,34 -18,32C-28,30 -24,10 -18,2Z', a); dot(c, -18, 0, 5, b, 3); },
  none: () => {},
};

const TOPPERS = {
  none: () => {},
  sail: (c, a, b) => { shape(c, 'M-26,10C-24,-14 -8,-34 14,-34C10,-20 18,-6 20,10Z', a); line(c, 'M-14,2L-2,-24M0,4L8,-22M11,5L13,-12', b, 2.6); },
  spikes: (c, a) => shape(c, 'M-28,12L-25,-9L-14,2L-9,-20L2,0L9,-18L15,3L25,-8L26,12Z', a),
  lantern: (c, a) => { line(c, 'M-2,6C-6,-26 14,-42 32,-30', INK, 4); const g = c.createRadialGradient(35, -23, 1, 35, -23, 22); g.addColorStop(0, 'rgba(255,240,150,.95)'); g.addColorStop(1, 'rgba(255,240,150,0)'); c.fillStyle = g; c.fillRect(10, -48, 50, 50); dot(c, 35, -23, 7.5, a, 3); dot(c, 33, -26, 2.4, '#fff7dc'); },
  antlers: (c, a) => { tube(c, 'M-6,6C-10,-8 -22,-12 -20,-32M-17,-15L-30,-22', a, 4.5); tube(c, 'M8,6C12,-8 24,-12 22,-32M19,-15L32,-22', a, 4.5); },
  sprout: (c, a, b) => { line(c, 'M0,8C2,-6 -2,-12 0,-22', INK, 4); shape(c, 'M0,-20C-16,-22 -20,-34 -18,-40C-6,-38 0,-30 0,-20Z', a, 3); shape(c, 'M0,-16C14,-18 20,-28 19,-35C7,-34 0,-26 0,-16Z', b, 3); },
  mohawk: (c, a, b) => { for (let i = -3; i <= 3; i++) { c.save(); c.translate(i * 7, 4 + Math.abs(i)); c.rotate(i * 0.13 - 0.18); shape(c, 'M-5,6C-7,-10 -3,-20 0,-26C4,-20 7,-10 5,6Z', i % 2 ? a : b, 3); c.restore(); } },
  antennae: (c, a) => { line(c, 'M4,8C2,-12 14,-26 28,-26M12,8C14,-8 26,-14 40,-12', INK, 3.4); dot(c, 29, -26, 5, a, 3); dot(c, 41, -12, 5, a, 3); },
  crown: (c, a, b) => { shape(c, 'M-17,8L-21,-17L-9,-6L0,-22L9,-6L21,-17L17,8Z', a); dot(c, 0, -2, 3.2, b, 2); },
  chimney: (c, a, b) => { shape(c, 'M-10,10L-8,-20L10,-20L12,10Z', a); shape(c, 'M-13,-19L-13,-27L15,-27L15,-19Z', b); c.globalAlpha = 0.55; dot(c, 2, -37, 6, '#efe6ee'); dot(c, -6, -48, 8, '#efe6ee'); dot(c, 3, -60, 5, '#efe6ee'); c.globalAlpha = 1; },
};

const SIDES = {
  none: () => {},
  fins: (c, a) => shape(c, 'M8,-4C2,2 -12,20 -26,20C-28,8 -20,-6 4,-10Z', a, 3.2),
  wings: (c, a, b) => { shape(c, 'M10,4C6,-14 -8,-44 -34,-50C-38,-36 -34,-26 -40,-20C-36,-10 -28,-8 -30,0C-18,6 -4,8 10,4Z', a, 3.2); line(c, 'M2,-4L-26,-38M-4,0L-32,-19', b, 2.6); },
  arms: (c, a) => { tube(c, 'M0,-2C8,12 16,14 26,4', a, 5.5); shape(c, 'M22,6C20,-2 27,-7 30,-4L33,-10L36,-3C41,-3 38,8 31,9C27,10 23,9 22,6Z', a, 2.8); },
  feathers: (c, a, b) => { for (const [r, col] of [[0.75, a], [0.35, b], [-0.05, a]]) { c.save(); c.rotate(r); shape(c, 'M6,0C-6,-9 -26,-9 -40,0C-26,9 -6,9 6,0Z', col, 2.8); line(c, 'M0,0L-30,0', INK, 1.4); c.restore(); } },
  oars: (c, a, b) => { tube(c, 'M4,-6L-16,22', b, 3); shape(c, 'M-11,19L-19,14C-32,24 -34,40 -28,44C-20,46 -10,32 -11,19Z', a, 3); },
};

const BELLY = {
  legs: (c, a, [x, y, w]) => { for (const [i, k] of [-1, -0.36, 0.3, 0.94].entries()) { const lx = x + k * w; tube(c, `M${lx},${y - 6}C${lx - 3},${y + 6} ${lx + (i % 2 ? 4 : -4)},${y + 10} ${lx},${y + 19}L${lx + 7},${y + 20}`, a, 4); } },
  tentacles: (c, a, [x, y, w], b) => { for (const [i, k] of [-1, -0.5, 0, 0.5, 1].entries()) { const lx = x + k * w, s = i % 2 ? 1 : -1; tube(c, `M${lx},${y - 6}C${lx + 9 * s},${y + 8} ${lx - 9 * s},${y + 18} ${lx + 5 * s},${y + 28 + (i % 3) * 4}`, i % 2 ? b : a, 4.2); } },
};

const PATTERNS = {
  plain: () => {},
  stripes: (c, a) => { for (let x = -84; x < 90; x += 21) line(c, `M${x + 6},-64C${x - 6},-20 ${x + 14},20 ${x},64`, a, 9); },
  spots: (c, a) => { for (let y = -52, r = 0; y < 60; y += 17, r++) for (let x = -86 + (r % 2) * 12; x < 90; x += 24) dot(c, x, y, 5.2 + ((x * 7 + y * 3) % 5 + 5) % 5 * 0.55, a); },
  belly: (c, a) => shape(c, 'M-100,12C-50,2 40,14 100,-6L100,90L-100,90Z', a, 0),
  saddle: (c, a) => shape(c, 'M-30,-70L22,-70C20,-30 10,2 -4,4C-20,2 -28,-30 -30,-70Z', a, 0),
  freckles: (c, a) => { for (let i = 0; i < 90; i++) dot(c, ((i * 61.8) % 176) - 88, ((i * 37.7) % 112) - 56, 1.3 + (i % 3) * 0.7, a); },
  scales: (c, a) => { c.lineWidth = 2.4; c.strokeStyle = a; for (let y = -56, r = 0; y < 60; y += 11, r++) for (let x = -90 + (r % 2) * 8; x < 90; x += 16) { c.beginPath(); c.arc(x, y, 8, 0.15, Math.PI - 0.15); c.stroke(); } },
  argyle: (c, a) => { for (let x = -88; x < 100; x += 28) shape(c, `M${x},-26L${x + 13},0L${x},26L${x - 13},0ZM${x + 14},-54L${x + 27},-28L${x + 14},-2L${x + 1},-28ZM${x + 14},2L${x + 27},28L${x + 14},54L${x + 1},28Z`, a, 0); },
  pinstripe: (c, a) => { for (let y = -58; y < 62; y += 9) line(c, `M-96,${y}C-40,${y + 5} 40,${y - 5} 96,${y}`, a, 2.4); },
};

function eyes(ctx, kind, [x, y, r], blink, front) {
  const white = '#fff7dc';
  const pair = front ? [[x - 24, y], [x, y]] : [[x, y]];
  const one = (ex, ey, er, { px = 0.28, py = 0.05, pr = 0.5 } = {}) => {
    dot(ctx, ex, ey, er, white, 3);
    if (blink) { dot(ctx, ex, ey, er, null, 3); line(ctx, `M${ex - er},${ey}L${ex + er},${ey}`, INK, 3.2); return; }
    dot(ctx, ex + er * px, ey + er * py, er * pr, INK); dot(ctx, ex + er * (px + 0.14), ey + er * (py - 0.2), er * 0.15, white);
  };
  const lid = (ex, ey, er, tilt) => { ctx.save(); ctx.translate(ex, ey); ctx.rotate(tilt); const p = new Path2D(); p.arc(0, 0, er + 0.6, Math.PI, 0); p.closePath(); shape(ctx, p, INK, 2); ctx.restore(); };
  switch (kind) {
    case 'wide': pair.forEach(([a, b]) => one(a, b, r * 1.25, { px: 0.12, pr: 0.32 })); break;
    case 'sleepy': pair.forEach(([a, b]) => { one(a, b, r * 1.1, { py: 0.35 }); if (!blink) lid(a, b, r * 1.1, 0.06); }); break;
    case 'googly': one(x - (front ? 24 : 5), y - 3, r * 1.3, { px: -0.35, py: 0.35, pr: 0.42 }); one(x + (front ? 2 : r * 1.7), y + 1, r * 0.95, { px: 0.4, py: -0.3, pr: 0.42 }); break;
    case 'angry': pair.forEach(([a, b], i) => { one(a, b, r * 1.1, { py: 0.2 }); line(ctx, i || !front ? `M${a - r * 1.5},${b - r * 1.6}L${a + r * 1.3},${b - r * 0.55}` : `M${a - r * 1.3},${b - r * 1.6}L${a + r * 1.4},${b - r * 0.6}`, INK, 5); }); break;
    case 'cyclops': one(x - (front ? 12 : 3), y, r * 1.7, { px: 0.2, pr: 0.42 }); break;
    case 'stalk': for (const [a, b, h] of front ? [[x - 24, y, 24], [x, y, 27]] : [[x - 9, y, 25], [x + 7, y, 30]]) { line(ctx, `M${a},${b}L${a + 2},${b - h}`, INK, 5.5); one(a + 2, b - h, r * 0.95); } break;
    case 'button': pair.forEach(([a, b]) => { dot(ctx, a, b, r * 0.72, INK); if (!blink) dot(ctx, a + r * 0.22, b - r * 0.24, r * 0.2, white); }); break;
    default: pair.forEach(([a, b]) => { one(a, b, r * 1.12, { px: -0.55, py: 0.12, pr: 0.42 }); if (!blink) line(ctx, `M${a - r * 1.2},${b - r * 0.45}L${a + r * 1.2},${b - r * 0.45}`, INK, 3.4); });
  }
}

function mouth(ctx, kind, [x, y], accent) {
  ctx.save(); ctx.translate(x, y);
  switch (kind) {
    case 'smile': line(ctx, 'M-16,-1C-12,7 -4,7 0,1', INK, 3.4); break;
    case 'pout': shape(ctx, 'M-5,-5C2,-8 7,-5 5,-1C9,2 4,8 -4,5C-7,2 -7,-2 -5,-5Z', '#e8776d', 3); line(ctx, 'M-4,0L5,-0.5', INK, 2.2); break;
    case 'moustache': line(ctx, 'M-8,6C-5,9 -1,8 1,6', INK, 3); shape(ctx, 'M-3,1C0,-6 8,-4 13,1C16,4 19,2 21,-1C20,8 9,10 -3,3C-12,11 -24,9 -26,0C-23,3 -20,4 -17,1C-13,-4 -5,-6 -3,1Z', INK, 0); break;
    case 'beak': shape(ctx, 'M-8,-7C6,-8 14,-2 19,4C10,5 0,4 -9,4Z', '#f2c14e', 3); shape(ctx, 'M-7,4C2,5 8,5 11,5C7,11 -2,11 -7,4Z', '#d99a2b', 3); break;
    case 'underbite': line(ctx, 'M-18,0C-10,-5 -4,-4 3,-1', INK, 3.4); shape(ctx, 'M-14,-2L-11,-10L-7,-3ZM-4,-3L0,-11L2,-2Z', '#fff7dc', 2.2); line(ctx, 'M-18,1C-14,8 0,9 4,0', INK, 3.4); break;
    case 'straw': tube(ctx, 'M-6,1L14,4L22,-9', '#fff7dc', 4); line(ctx, 'M0,2L2,2.4M8,3L10,3.4M17,-1L18,-3', '#e8553d', 4); break;
    case 'fangs': line(ctx, 'M-20,-2C-12,2 -4,2 3,-3', INK, 3.4); shape(ctx, 'M-15,0L-12,11L-8,1ZM-4,0.5L0,10L2,-1.5Z', '#fff7dc', 2.2); break;
    default: shape(ctx, 'M-26,-6C-14,-1 -4,-2 4,-8C5,4 -2,12 -11,12C-20,12 -26,4 -26,-6Z', '#fff7dc', 3); line(ctx, 'M-25,2C-14,6 -4,4 3,-1M-20,-3L-19,9M-14,-2L-13,12M-8,-2L-7,11M-2,-4L-1,7', INK, 1.8);
  }
  ctx.restore();
}

/** Draw a creature at the origin. opts: blink, hat */
export function drawCreature(ctx, genes, { blink = false, hat = false } = {}) {
  const b = BODIES[genes.body] || BODIES.fish;
  const [c1, c2, c3] = [COLORS[genes.c1], COLORS[genes.c2], COLORS[genes.c3]];
  const long = 0.84 + 0.36 * genes.length / 100, fat = 0.82 + 0.38 * genes.heft / 100;
  const [sx, sy] = b.upright ? [fat, long] : [long, fat];
  const at = ([x, y]) => [x * sx, y * sy];
  const put = (p, fn, angle = 0, k = 1) => { ctx.save(); ctx.translate(...at(p)); ctx.rotate(angle * Math.PI / 180); ctx.scale(k, k); fn(); ctx.restore(); };
  const belly = [b.belly[0] * sx, b.belly[1] * sy, b.belly[2] * sx];
  const front = genes.body === 'crab';
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // Behind the body
  const far = shade(c3, -0.35);
  if (SIDES[genes.sides]) put([b.side[0] + 12, b.side[1] - 6], () => SIDES[genes.sides](ctx, far, shade(c2, -0.35)));
  if (genes.body === 'jelly') for (const [i, x] of [-26, -9, 9, 26].entries()) tube(ctx, `M${x * sx},4C${x * sx + 8},24 ${x * sx - 8},36 ${x * sx + (i % 2 ? 5 : -5)},${56 + (i % 2) * 9}`, i % 2 ? c2 : shade(c1, 0.25), 3.6);
  if (genes.body === 'crab') {
    if (genes.sides !== 'legs') BELLY.legs(ctx, shade(c1, -0.2), belly);
    for (const s of [-1, 1]) { ctx.save(); ctx.translate(44 * sx * s, -8 * sy); ctx.scale(s, 1); tube(ctx, 'M-6,4C8,4 10,-6 13,-14', c1, 6); shape(ctx, 'M8,-14C4,-28 12,-38 22,-36L19,-26L28,-34C35,-26 28,-10 18,-9C13,-9 9,-10 8,-14Z', c1, 3.2); ctx.restore(); }
  }
  put(b.tail, () => TAILS[genes.tail](ctx, c3, c2), b.tail[2]);
  put(b.top, () => TOPPERS[genes.topper](ctx, c3, c2));
  if (BELLY[genes.sides]) BELLY[genes.sides](ctx, c3, belly, shade(c3, -0.25));

  // Body: colour, pattern, a hard paper shadow, then the ink line
  const body = new Path2D(); body.addPath(new Path2D(b.d), new DOMMatrix([sx, 0, 0, sy, 0, 0]));
  ctx.save(); ctx.clip(body);
  ctx.fillStyle = c1; ctx.fillRect(-120, -110, 240, 220);
  PATTERNS[genes.pattern](ctx, c2);
  ctx.globalAlpha = 0.2;
  const low = new Path2D(); low.addPath(new Path2D('M-130,-120H130V120H-130Z')); low.addPath(new Path2D(b.d), new DOMMatrix([sx, 0, 0, sy, 5, -8]));
  ctx.fillStyle = INK; ctx.fill(low, 'evenodd');
  ctx.globalAlpha = 1; ctx.restore();
  shape(ctx, body, null, 3.8);

  if (genes.body === 'snail') {
    ctx.save(); ctx.translate(-14 * sx, -4 * sy); ctx.scale(sx, sy);
    dot(ctx, 0, 0, 32, c2, 3.6); line(ctx, 'M24,8C18,26 -16,26 -20,2C-22,-18 8,-22 13,-4C15,8 -4,12 -7,2C-8,-3 -3,-6 1,-4', shade(c2, -0.55), 4); ctx.restore();
  }
  if (genes.body === 'shrimp') line(ctx, `M${2 * sx},${-37 * sy}C${-6 * sx},${-20 * sy} ${-2 * sx},${-6 * sy} ${4 * sx},${5 * sy}M${-18 * sx},${-29 * sy}C${-20 * sx},${-12 * sy} ${-16 * sx},0 ${-8 * sx},${9 * sy}M${-36 * sx},${-12 * sy}C${-30 * sx},0 ${-28 * sx},${10 * sy} ${-20 * sx},${18 * sy}`, shade(c1, -0.5), 2.6);
  if (genes.body === 'grouper') line(ctx, `M${8 * sx},${-20 * sy}C${-2 * sx},${-4 * sy} ${0},${14 * sy} ${12 * sx},${26 * sy}`, shade(c1, -0.5), 3);
  if (genes.body === 'puffer') for (let i = 0; i < 9; i++) { const a = 2 + i * 0.42; const [x, y] = [Math.cos(a) * 30 * sx, Math.sin(a) * 29 * sy]; line(ctx, `M${x},${y}l${Math.cos(a) * 6},${Math.sin(a) * 6}`, shade(c1, -0.55), 2.6); }

  if (SIDES[genes.sides]) put(b.side, () => SIDES[genes.sides](ctx, c3, c2));
  const [ex, ey] = at(b.eye), [mx, my] = at(b.mouth);
  mouth(ctx, genes.mouth, [mx, my], c3);
  eyes(ctx, genes.eyes, [ex, ey, b.eye[2]], blink, front);
  if (hat) put([b.top[0] + (b.upright || front ? 2 : 8), b.top[1] + 4], () => {
    shape(ctx, 'M-15,2L3,-36L17,2C8,7 -6,7 -15,2Z', '#f49ab0', 3.4); line(ctx, 'M-7,-8L10,-14M-2,-20L6,-23', '#fff7dc', 4); dot(ctx, 3, -37, 6, '#f2c14e', 3);
  }, 12);
  ctx.restore();
}

// ---- Sprites: draw once, then bend the picture. Cheap enough for forty of them. ----
const BOX = { w: 240, h: 264 }, LONG = { w: 328, h: 264 };
/** Room to draw one in. Eels and squid need more of it. */
export const boxOf = (genes) => (genes.body === 'eel' || genes.body === 'squid' ? LONG : BOX);
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

export function sprite(genes, scale, opts) {
  const box = boxOf(genes), c = canvasOf(box.w * scale, box.h * scale), x = c.getContext('2d');
  x.scale(scale, scale); x.translate(box.w / 2, box.h / 2);
  drawCreature(x, genes, opts);
  return c;
}

/** Draw a sprite bent along its length (or height, for the upright and the leafy).
    Each slice is sheared to meet the next one, so the ink line never steps. */
export function wave(ctx, img, w, h, { phase = 0, amp = 0, vertical = false, fromTop = false, slices = 9 } = {}) {
  if (!amp) { ctx.drawImage(img, -w / 2, -h / 2, w, h); return; }
  const n = slices, iw = img.width, ih = img.height, m = ctx.getTransform(), a = m.a, b = m.b, c = m.c, d = m.d, e = m.e, f = m.f; // plain numbers: reading a matrix is slow
  const bend = vertical
    ? (t) => { const q = fromTop ? 1 - t : t; return Math.sin(phase - q * 2.6) * amp * q * q; } // q: 1 at the loose end
    : (t) => { const q = 1 - t; return Math.sin(phase - q * 3.4) * amp * (0.12 + q * q); };
  for (let i = 0, from = bend(0); i < n; i++) {
    const to = bend((i + 1) / n);
    if (vertical) {
      const y0 = -h / 2 + h * i / n, lean = (to - from) / (h / n), off = from - lean * y0;
      const sy = Math.floor(ih * i / n), sh = Math.min(ih - sy, Math.ceil(ih / n) + 2);
      ctx.setTransform(a, b, c + a * lean, d + b * lean, e + a * off, f + b * off);
      ctx.drawImage(img, 0, sy, iw, sh, -w / 2, -h / 2 + h * sy / ih, w, h * sh / ih);
    } else {
      const x0 = -w / 2 + w * i / n, lean = (to - from) / (w / n), off = from - lean * x0;
      const sx = Math.floor(iw * i / n), sw = Math.min(iw - sx, Math.ceil(iw / n) + 2);
      ctx.setTransform(a + c * lean, b + d * lean, c, d, e + c * off, f + d * off);
      ctx.drawImage(img, sx, 0, sw, ih, -w / 2 + w * sx / iw, -h / 2, w * sw / iw, h);
    }
    from = to;
  }
  ctx.setTransform(a, b, c, d, e, f);
}

/** Where the creature actually is, however long its owner made it. Units are drawing units. */
const extents = new Map();
export function extent(genes, opts = {}) {
  const key = `${JSON.stringify(genes)}${!!opts.hat}`; let e = extents.get(key); if (e) return e;
  const R = 260, q = 0.25, c = canvasOf(R * 2 * q, R * 2 * q), x = c.getContext('2d', { willReadFrequently: true }); x.scale(q, q); x.translate(R, R); drawCreature(x, genes, opts);
  const { data } = x.getImageData(0, 0, c.width, c.height); let l = c.width, r = 0, t = c.height, b = 0;
  for (let i = 3, n = 0; i < data.length; i += 4, n++) if (data[i] > 40) { const px = n % c.width, py = Math.floor(n / c.width); if (px < l) l = px; if (px > r) r = px; if (py < t) t = py; if (py > b) b = py; }
  e = r < l ? { cx: 0, cy: 0, w: 200, h: 200 } : { cx: (l + r + 1) / 2 / q - R, cy: (t + b + 1) / 2 / q - R, w: (r - l + 1) / q, h: (b - t + 1) / q };
  if (extents.size > 300) extents.clear();
  extents.set(key, e); return e;
}
// In the maker, look at the part being chosen rather than the whole animal.
const CLOSE_UP = { mouth: [-6, 0, 74], eyes: [-8, -8, 86], tail: [-22, 0, 104], topper: [0, -14, 104] };
function closeUp(genes, part) {
  const b = BODIES[genes.body] || BODIES.fish, [dx, dy, w] = CLOSE_UP[part], long = 0.84 + 0.36 * genes.length / 100, fat = 0.82 + 0.38 * genes.heft / 100, [sx, sy] = b.upright ? [fat, long] : [long, fat];
  const [ax, ay, angle = 0] = b[{ mouth: 'mouth', eyes: 'eye', tail: 'tail', topper: 'top' }[part]], a = part === 'tail' ? angle * Math.PI / 180 : 0;
  return { cx: ax * sx + dx * Math.cos(a) - dy * Math.sin(a), cy: ay * sy + dx * Math.sin(a) + dy * Math.cos(a), w, h: w * 0.8 };
}
/** A portrait that fills its frame. `part` zooms in on one feature. */
export function thumb(genes, px, { part, ...opts } = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = canvasOf(px * dpr, px * dpr * 0.87), x = c.getContext('2d');
  const e = CLOSE_UP[part] ? closeUp(genes, part) : extent(genes, opts), k = Math.min(c.width * 0.94 / e.w, c.height * 0.94 / e.h);
  x.translate(c.width / 2, c.height / 2); x.scale(k, k); x.translate(-e.cx, -e.cy);
  drawCreature(x, genes, opts);
  return c;
}

// ---- Scenery. Origin is where it meets the sand; about 100-190 units tall. ----
const P = { green: '#8fb94b', deep: '#3f8f5f', teal: '#2fa39a', coral: '#e8553d', pink: '#f49ab0', mustard: '#f2c14e', bone: '#f6e7c1', plum: '#6b4a5e', violet: '#8a6fd1', grey: '#a9a3b8' };

export const PLANT_ART = {
  kelp: (c) => { for (const [x, h, col] of [[-22, 150, P.deep], [18, 170, P.green], [0, 195, P.deep]]) { line(c, `M${x},0C${x - 12},-${h * 0.35} ${x + 12},-${h * 0.7} ${x},-${h}`, INK, 6); for (let i = 1; i < 8; i++) { const y = -h * i / 8, s = i % 2 ? 1 : -1; shape(c, `M${x},${y}C${x + 12 * s},${y - 14} ${x + 30 * s},${y - 12} ${x + 34 * s},${y - 24}C${x + 18 * s},${y - 30} ${x + 4 * s},${y - 18} ${x},${y}Z`, col, 3); } } },
  fern: (c) => { for (const [a, h] of [[-0.55, 95], [-0.2, 125], [0.18, 130], [0.55, 95]]) { c.save(); c.rotate(a); line(c, `M0,0L0,-${h}`, INK, 5); for (let i = 1; i < 10; i++) { const y = -h * i / 10, w = 24 * (1 - i / 12); shape(c, `M0,${y}Q-${w},${y - 4} -${w},${y - 13}Q-6,${y - 14} 0,${y}Q6,${y - 14} ${w},${y - 13}Q${w},${y - 4} 0,${y}Z`, P.teal, 2.6); } c.restore(); } },
  bulbs: (c) => { for (const [x, h, r] of [[-30, 70, 13], [-10, 118, 16], [14, 88, 13], [34, 124, 15]]) { line(c, `M${x * 0.4},0C${x},-${h * 0.4} ${x * 0.8},-${h * 0.7} ${x},-${h}`, INK, 5); dot(c, x, -h, r, P.mustard, 3.4); dot(c, x - r * 0.3, -h - r * 0.35, r * 0.28, '#fff7dc'); } },
  fan: (c) => { tube(c, 'M0,0L0,-34', P.coral, 8); shape(c, 'M0,-24C-40,-34 -70,-74 -58,-112C-46,-108 -44,-128 -28,-134C-18,-124 -8,-146 4,-144C14,-134 26,-144 36,-130C50,-128 48,-112 60,-108C70,-72 38,-34 0,-24Z', P.coral); line(c, 'M0,-28L-44,-100M0,-28L-16,-124M0,-28L16,-130M0,-28L46,-98M-24,-66L-52,-82M24,-66L54,-78', shade(P.coral, -0.4), 3); },
  grass: (c) => { for (let i = -5; i <= 5; i++) { const h = 74 + ((i * 37) % 40 + 40) % 40, x = i * 8; shape(c, `M${x - 5},2C${x - 8},-${h * 0.5} ${x + i * 3},-${h * 0.8} ${x + i * 5},-${h}C${x + i * 4 + 6},-${h * 0.7} ${x + 7},-${h * 0.4} ${x + 5},2Z`, i % 2 ? P.green : '#b9c653', 3); } },
  anemone: (c) => { for (let i = -5; i <= 5; i++) tube(c, `M${i * 6},-34C${i * 9},-60 ${i * 10 + 6},-66 ${i * 12},-${98 - Math.abs(i) * 7}`, i % 2 ? P.pink : '#f7c3cd', 8); shape(c, 'M-36,2C-30,-14 -40,-34 -36,-42C-20,-34 20,-34 36,-42C40,-34 30,-14 36,2Z', P.violet); },
};

export const DECOR_ART = {
  toaster: (c) => { shape(c, 'M-34,-46C-34,-74 -8,-74 -8,-58L-8,-46ZM2,-46L2,-60C2,-76 32,-76 30,-46Z', '#c98a4b'); shape(c, 'M-50,0L-50,-42C-50,-54 -44,-58 -34,-58L34,-58C44,-58 50,-54 50,-42L50,0Z', P.grey); shape(c, 'M50,-40L60,-40L60,-30L50,-30Z', INK, 2); dot(c, 30, -16, 7, P.coral, 3); line(c, 'M-38,-14L10,-14M-38,-24L10,-24', shade(P.grey, -0.4), 3); line(c, 'M-50,-8C-74,-4 -66,-30 -84,-24', INK, 4); },
  gnome: (c) => { shape(c, 'M-24,0C-30,-30 -20,-44 0,-44C20,-44 30,-30 24,0Z', P.teal); shape(c, 'M-18,-42C-24,-20 -8,-8 0,-6C8,-8 24,-20 18,-42Z', P.bone); shape(c, 'M-20,-46C-18,-66 18,-66 20,-46C14,-38 -14,-38 -20,-46Z', '#efb08c'); dot(c, 0, -47, 5, '#e58a72', 2.6); dot(c, -8, -53, 2.2, INK); dot(c, 8, -53, 2.2, INK); shape(c, 'M-25,-56C-14,-62 14,-62 25,-56L6,-112Z', P.coral); shape(c, 'M-28,2C-26,-8 -4,-8 -3,2ZM3,2C4,-8 26,-8 28,2Z', INK, 0); },
  castle: (c) => { shape(c, 'M-46,0L-46,-84L-36,-84L-36,-74L-28,-74L-28,-84L-18,-84L-18,-50L18,-50L18,-100L28,-100L28,-90L36,-90L36,-100L46,-100L46,0Z', '#b79ac0'); shape(c, 'M-14,0L-14,-20C-14,-36 14,-36 14,-20L14,0Z', INK, 2); dot(c, -32, -56, 5, INK); dot(c, 32, -70, 5, INK); line(c, 'M32,-100L32,-126', INK, 4); shape(c, 'M32,-126L54,-118L32,-110Z', P.coral, 3); line(c, 'M-40,-30L-28,-30M22,-36L36,-36M-30,-18L-20,-18', shade('#b79ac0', -0.35), 3); },
  cone: (c) => { shape(c, 'M-38,0L-38,-10L38,-10L38,0Z', '#d9632b'); shape(c, 'M-26,-10L-6,-84C-4,-90 4,-90 6,-84L26,-10Z', '#f28f3b'); shape(c, 'M-19,-36L-13,-56L13,-56L19,-36Z', P.bone, 3); },
  toilet: (c) => { shape(c, 'M-46,-52L-46,-104L-14,-104L-14,-52Z', '#e9e4f0'); shape(c, 'M-50,-104L-50,-113L-10,-113L-10,-104Z', '#fff7dc'); shape(c, 'M-40,0C-30,-14 -40,-26 -44,-52L44,-52C44,-28 18,-24 14,-14C12,-6 20,-4 22,0Z', '#e9e4f0'); shape(c, 'M-46,-52C-46,-62 46,-62 48,-52C46,-44 -44,-44 -46,-52Z', '#fff7dc'); line(c, 'M-40,-94L-30,-94', P.mustard, 5); },
  disco: (c) => { dot(c, 0, -46, 42, '#c9bfe0', 3.8); c.save(); c.beginPath(); c.arc(0, -46, 41, 0, TAU); c.clip(); for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { const v = (x * 5 + y * 3) % 7; if (v < 4) { c.fillStyle = [P.pink, '#fff7dc', P.teal, P.mustard][v]; c.fillRect(-46 + x * 11, -88 + y * 11, 9, 9); } } c.restore(); dot(c, 0, -46, 42, null, 3.8); shape(c, 'M-8,-86L8,-86L6,-96L-6,-96Z', P.plum); },
  sign: (c) => { line(c, 'M0,0L0,-60', INK, 11); line(c, 'M0,0L0,-60', '#b08968', 5); c.save(); c.rotate(-0.07); shape(c, 'M-54,-118L54,-118L54,-54L-54,-54Z', P.bone); c.fillStyle = INK; c.font = '700 24px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillText('NO FISHING', 0, -90); c.font = '500 15px "Barlow Condensed", sans-serif'; c.fillText('(please)', 0, -70); c.restore(); },
  boot: (c) => { shape(c, 'M-28,-92L16,-92L18,-38C34,-34 52,-28 50,-8L-30,-8Z', '#8d5f45'); shape(c, 'M-34,0L-34,-10L54,-10L54,0Z', INK, 2); shape(c, 'M-32,-96L20,-96L20,-84L-32,-84Z', '#a97a58'); line(c, 'M2,-72L16,-66M2,-60L17,-54M4,-48L18,-42', P.bone, 3.4); },
  anchor: (c) => { c.save(); c.translate(0, -4); c.rotate(0.24); tube(c, 'M0,-92L0,-8', P.grey, 9); tube(c, 'M-26,-76L26,-76', P.grey, 8); tube(c, 'M-44,-36C-42,-8 -18,-4 0,-4C18,-4 42,-8 44,-36', P.grey, 9); dot(c, 0, -102, 10, null, 9); c.strokeStyle = P.grey; c.lineWidth = 4; c.beginPath(); c.arc(0, -102, 10, 0, TAU); c.stroke(); c.restore(); },
  chair: (c) => { line(c, 'M-34,0L24,-52M30,0L-28,-46', INK, 9); line(c, 'M-34,0L24,-52M30,0L-28,-46', P.grey, 4); shape(c, 'M-34,-40L32,-48L34,-60L-34,-52Z', P.teal); shape(c, 'M-34,-50L-56,-112L-42,-116L-20,-54Z', P.coral); line(c, 'M-50,-96L-36,-100M-45,-82L-31,-86M-40,-68L-27,-72', P.bone, 4); shape(c, 'M4,-50C6,-62 20,-66 26,-54L24,-48Z', P.green, 3); },
};

export function drawStone(c) { shape(c, 'M-34,2C-46,-30 -24,-74 2,-74C28,-74 44,-30 34,2Z', '#9b92a8'); line(c, 'M-14,-48L-4,-38L-12,-28', shade('#9b92a8', -0.4), 3); }
/** The mystery egg. `done` 0..1 decides how cracked it is. */
export function drawEgg(c, done) {
  const g = c.createRadialGradient(0, -52, 10, 0, -52, 96); g.addColorStop(0, `rgba(255,236,150,${0.3 + done * 0.4})`); g.addColorStop(1, 'rgba(255,236,150,0)'); c.fillStyle = g; c.fillRect(-104, -160, 208, 200);
  shape(c, 'M-44,2C-62,-40 -30,-112 0,-112C30,-112 62,-40 44,2C24,10 -24,10 -44,2Z', '#f6e7c1', 4);
  for (const [x, y, r, col] of [[-20, -62, 9, '#c45fa8'], [16, -80, 7, '#2fa39a'], [24, -34, 11, '#e8553d'], [-26, -22, 7, '#2fa39a'], [-2, -40, 5, '#c45fa8'], [-4, -94, 4, '#e8553d']]) dot(c, x, y, r, col);
  if (done > 0.15) line(c, 'M-6,-108L4,-92L-6,-80L6,-68', INK, 3.4);
  if (done > 0.45) line(c, 'M6,-68L-10,-56L2,-46M6,-68L24,-60L30,-46', INK, 3.4);
  if (done > 0.75) { line(c, 'M2,-46L-14,-34L-30,-40M30,-46L22,-20', INK, 3.4); shape(c, 'M-8,-74L10,-80L14,-62L-4,-58Z', INK, 0); dot(c, 3, -69, 4.4, '#fff7dc'); dot(c, 4, -69, 2, INK); }
}
export function drawTombstone(c) {
  shape(c, 'M-22,2L-22,-36C-22,-60 22,-60 22,-36L22,2Z', '#bdb4c9'); line(c, 'M-8,-36L8,-36M0,-44L0,-22', shade('#bdb4c9', -0.5), 4);
}

// Small crimes, drawn like the scenery so they fit the same frames.
export const MISCHIEF_ART = {
  glass: (c) => { line(c, 'M26,-128L52,-10', '#8fc4c0', 7); for (const [x, y, r] of [[8, -92, -0.5], [2, -74, 0], [10, -56, 0.5]]) { c.save(); c.translate(x + 48, y); c.rotate(r); line(c, 'M0,0L16,0', P.coral, 5); c.restore(); } shape(c, 'M34,-82C36,-92 24,-94 14,-90L-22,-78C-40,-82 -58,-70 -62,-48C-64,-26 -46,-16 -28,-20L-8,-28C2,-32 0,-42 -6,-44C2,-48 0,-58 -8,-60L-10,-64L24,-72C30,-74 34,-78 34,-82Z', '#efb08c'); line(c, 'M-24,-44L-6,-44M-26,-58L-10,-61', INK, 3); shape(c, 'M-56,-74L-78,-66L-72,-14L-48,-18Z', P.teal); },
  lunch: (c) => { shape(c, 'M-60,-8L-60,-22L60,-22L60,-8C60,0 -60,0 -60,-8Z', '#d99a5b'); shape(c, 'M-64,-22C-50,-34 -40,-18 -26,-28C-12,-36 0,-18 14,-28C28,-36 44,-18 64,-26L62,-38L-62,-38Z', P.green); shape(c, 'M-62,-36L62,-36L62,-50L-62,-50Z', P.coral); shape(c, 'M-60,-50C-62,-92 -30,-100 0,-100C10,-100 14,-98 20,-96C16,-86 28,-84 28,-76C40,-78 40,-66 50,-68C58,-62 60,-56 60,-50Z', '#e8b06a'); line(c, 'M-36,-80L-30,-82M-14,-88L-8,-88M-20,-70L-14,-71', P.bone, 5); },
  rumour: (c) => { shape(c, 'M-10,-60C-10,-86 70,-86 70,-56C70,-34 44,-28 26,-30L34,-8L8,-30C-6,-34 -10,-44 -10,-60Z', P.violet); shape(c, 'M-72,-92C-72,-124 26,-126 26,-90C26,-64 -8,-58 -24,-60L-46,-34L-44,-62C-62,-66 -72,-76 -72,-92Z', P.bone); for (const x of [-46, -23, 0]) dot(c, x, -91, 6, INK); },
  hat: (c) => { shape(c, 'M-48,-4L4,-122L52,-10C24,6 -20,8 -48,-4Z', P.pink); line(c, 'M-28,-34L24,-62M-12,-74L16,-88M-32,-10L36,-30', '#fff7dc', 9); dot(c, 4, -124, 15, P.mustard, 3.4); },
};

const itemBox = { w: 210, h: 230, foot: 216 };
export function itemSprite(draw, scale) {
  const c = canvasOf(itemBox.w * scale, itemBox.h * scale), x = c.getContext('2d');
  x.scale(scale, scale); x.translate(itemBox.w / 2, itemBox.foot); x.lineJoin = 'round'; x.lineCap = 'round';
  draw(x);
  return c;
}
export { itemBox };

export function itemThumb(draw, px) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), c = canvasOf(px * dpr, px * dpr * 1.12), x = c.getContext('2d');
  const k = px * dpr / 176; x.translate(c.width / 2, c.height - 8 * k); x.scale(k, k); x.lineJoin = 'round'; x.lineCap = 'round';
  draw(x); return c;
}

export const speciesOf = (genes) => bodyOf(genes).noun;
export { PARTS };
