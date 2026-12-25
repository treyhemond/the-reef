// Everything alive (or recently so) is drawn here, as cut paper with an ink line.
// Animals face right, centred on 0,0, with a body roughly 100 units long.
import { toneOf } from './shared/parts.js';

export const INK = '#07151a';
const TAU = Math.PI * 2, BONE = '#fbf3dc';

export function shade(hex, amt) { // amt -1..1: toward ink or toward cream
  const to = amt < 0 ? [7, 21, 26] : [255, 247, 220];
  const n = parseInt(hex.slice(1), 16), k = Math.abs(amt);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (to[i] - v) * k));
  return `rgb(${ch.join(',')})`;
}

export function shape(ctx, path, fill, lw = 3.4) {
  if (typeof path === 'string') path = new Path2D(path);
  if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
  if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(path); }
}
export function line(ctx, d, color = INK, lw = 3.4) {
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke(new Path2D(d));
}
export const dot = (ctx, x, y, r, fill, lw = 0) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); shape(ctx, p, fill, lw); };
export const oval = (ctx, x, y, rx, ry, fill, lw = 0, turn = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, turn, 0, TAU); shape(ctx, p, fill, lw); };
export const tube = (ctx, d, color, w) => { line(ctx, d, INK, w + 6); line(ctx, d, color, w); };
/** The main shape: colour, markings kept inside the lines, a hard paper shadow, then the ink. */
export function hull(ctx, d, fill, marks, lw = 3.8) {
  const p = new Path2D(d);
  ctx.save(); ctx.clip(p); ctx.fillStyle = fill; ctx.fillRect(-170, -130, 340, 260); marks?.();
  const low = new Path2D('M-190,-150H190V150H-190Z'); low.addPath(p, new DOMMatrix([1, 0, 0, 1, 4, -8]));
  ctx.globalAlpha = 0.24; ctx.fillStyle = INK; ctx.fill(low, 'evenodd'); ctx.restore();
  shape(ctx, p, null, lw);
}
export function eye(ctx, x, y, r, { iris = BONE, pupil = 0.55, slit = 0, blink = false } = {}) {
  dot(ctx, x, y, r, iris, 2.8);
  if (blink) { line(ctx, `M${x - r},${y}L${x + r},${y}`, INK, 3); return; }
  if (slit) oval(ctx, x + r * 0.1, y, slit < 0 ? r * 0.72 : r * slit, slit < 0 ? r * -slit : r * 0.78, INK); else dot(ctx, x + r * 0.2, y + r * 0.05, r * pupil, INK);
  dot(ctx, x + r * 0.38, y - r * 0.34, Math.max(1, r * 0.2), '#fff');
}
export const bead = (ctx, x, y, r, blink) => { if (blink) return line(ctx, `M${x - r},${y}L${x + r},${y}`, INK, 2.6); dot(ctx, x, y, r, INK); dot(ctx, x + r * 0.3, y - r * 0.35, r * 0.32, '#fff'); };
// Repeatable speckles. n of them, over a box.
export function spots(ctx, n, [x0, y0, x1, y1], r, color, spread = 0.6) { for (let i = 0; i < n; i++) dot(ctx, x0 + ((i * 75.488) % 100) / 100 * (x1 - x0), y0 + ((i * 56.984 + 11) % 100) / 100 * (y1 - y0), r * (1 - spread / 2 + ((i * 7) % 5) / 5 * spread), color); }
function scales(ctx, color, step = 13, lw = 2) { ctx.lineWidth = lw; ctx.strokeStyle = color; for (let y = -60, r = 0; y < 66; y += step * 0.72, r++) for (let x = -80 + (r % 2) * step / 2; x < 80; x += step) { ctx.beginPath(); ctx.arc(x, y, step * 0.52, -1.1, 1.1); ctx.stroke(); } }
const rays = (ctx, from, tos, color, lw = 2.2) => line(ctx, tos.map(([x, y]) => `M${from[0]},${from[1]}L${x},${y}`).join(''), color, lw);

// ---- The residents. (ctx, [main, second, accent], blinking) ----------------
// `top` is where a hat goes: x, y, tilt in degrees. `upright` ones stretch the other way. `long` ones need a bigger picture.
const ANIMALS = {
  manatee: { top: [44, -13, 14], long: true, draw(c, [a, b, d], blink) {
    shape(c, 'M10,14C16,30 10,46 0,48C-10,46 -10,28 -4,12Z', shade(a, -0.35));
    shape(c, 'M-46,-4C-60,-10 -72,-24 -90,-20C-104,-14 -104,16 -90,22C-72,26 -60,14 -46,10Z', a); line(c, 'M-62,-4C-74,-8 -82,-8 -92,-6M-62,8C-74,12 -82,12 -92,10', shade(a, -0.4), 2.4);
    hull(c, 'M70,8C71,-6 62,-14 50,-16C38,-32 4,-42 -22,-34C-42,-28 -52,-10 -56,3C-50,24 -26,37 4,37C28,37 42,30 50,24C62,25 69,18 70,8Z', a, () => {
      shape(c, 'M-60,20C-20,30 30,28 60,14L60,60L-60,60Z', b, 0); c.globalAlpha = 0.8; for (const [x, y, r] of [[-26, -34, 11], [-12, -38, 9], [2, -37, 7], [-38, -26, 6]]) oval(c, x, y, r * 1.5, r * 0.8, d); c.globalAlpha = 1;
      line(c, 'M34,-24C28,-12 28,4 34,16M22,-34C17,-22 17,-8 20,2', shade(a, -0.35), 2.6); line(c, 'M-34,-4L-24,0M-30,4L-18,8M-6,-14L6,-12', shade(a, 0.35), 2.2);
    });
    hull(c, 'M71,8C71,-3 64,-8 56,-7C47,-5 46,8 50,18C54,25 70,22 71,8Z', b, () => spots(c, 10, [52, 4, 70, 20], 1.4, shade(a, -0.5)), 3);
    line(c, 'M56,17C61,19 66,17 69,13', INK, 2.8); oval(c, 63, -2, 2.6, 1.6, INK); bead(c, 46, -5, 4.2, blink);
    shape(c, 'M26,20C28,38 16,54 4,54C-6,50 0,28 12,16Z', a); line(c, 'M4,50L6,45M9,51L11,45M14,49L15,43', b, 2.6);
  } },
  greenturtle: { top: [60, -22, 14], long: true, draw(c, [a, b, d], blink) {
    const skin = (path) => hull(c, path, b, () => { for (let y = -60; y < 70; y += 11) for (let x = -90; x < 90; x += 12) oval(c, x + (y % 2) * 5, y, 4.4, 3.8, d); }, 3.4);
    skin('M22,-6C26,-26 14,-46 -4,-56C-14,-50 -4,-28 4,-8Z'); skin('M-38,4C-52,6 -66,18 -68,30C-54,32 -38,22 -28,12Z');
    hull(c, 'M38,-4C44,-20 62,-24 74,-14C80,-6 77,6 64,8C52,9 42,8 38,4Z', b, () => { for (const [x, y] of [[56, -18], [66, -16], [60, -8], [50, -10], [48, -1], [70, -8]]) oval(c, x, y, 4.4, 3.4, d); });
    line(c, 'M77,-3C72,0 66,1 61,0', INK, 2.8); eye(c, 63, -9, 5, { iris: INK, blink });
    shape(c, 'M-46,8C-20,22 26,18 42,6L38,-2L-44,0Z', b);
    hull(c, 'M-52,6C-46,-26 -10,-42 18,-31C36,-24 44,-8 44,3C26,11 -24,14 -52,6Z', a, () => {
      for (const [x, y, w] of [[-26, -14, 19], [0, -22, 20], [25, -14, 18], [-10, 4, 16], [14, 3, 16], [38, 2, 13], [-36, 6, 14]]) { c.save(); c.translate(x, y); shape(c, `M${-w * 0.55},${-w * 0.62}L${w * 0.5},${-w * 0.62}L${w * 0.68},0L${w * 0.45},${w * 0.6}L${-w * 0.5},${w * 0.6}L${-w * 0.68},0Z`, shade(a, 0.16), 0); rays(c, [0, w * 0.4], [[-w * 0.4, -w * 0.45], [0, -w * 0.55], [w * 0.4, -w * 0.45]], shade(d, -0.1), 2.4); c.restore(); }
      line(c, 'M-60,10C-24,18 26,14 50,6', shade(a, 0.4), 5);
    });
    skin('M26,4C24,24 6,48 -16,56C-24,46 -12,24 4,8Z');
  } },
  parrotfish: { top: [14, -31, 4], draw(c, [a, b, d], blink) {
    shape(c, 'M-40,-8C-52,-16 -62,-32 -80,-36C-70,-16 -70,16 -80,36C-62,32 -52,16 -40,9Z', a); shape(c, 'M-60,-14C-54,-6 -54,6 -60,14C-66,6 -66,-6 -60,-14Z', d, 0);
    shape(c, 'M34,-24C18,-44 -20,-42 -38,-26L-34,-10L30,-16Z', b); shape(c, 'M4,24C-6,38 -26,36 -38,22L-32,10Z', b); line(c, 'M20,-36L16,-26M4,-40L2,-28M-12,-39L-12,-26M-26,-33L-24,-20', shade(b, -0.4), 2.2);
    hull(c, 'M56,4C54,-16 32,-32 0,-29C-22,-27 -38,-12 -48,-7L-48,8C-38,12 -22,28 0,30C28,33 54,24 56,4Z', a, () => { scales(c, shade(a, -0.35)); shape(c, 'M22,-40C16,-14 16,14 24,40L80,40L80,-40Z', a, 0); line(c, 'M54,-6C42,-12 30,-10 20,-4M52,12C40,8 30,10 22,18', b, 5.5); });
    dot(c, 17, -13, 4.6, d, 2); shape(c, 'M50,-3C58,-2 62,2 61,6L49,7ZM49,8L59,8C58,13 54,15 50,14Z', BONE, 2.6); eye(c, 33, -8, 7.5, { iris: '#ffd9a0', blink });
    shape(c, 'M12,6C2,8 -12,18 -20,30C-6,30 10,24 16,14Z', shade(b, 0.1), 3);
  } },
  angelfish: { top: [20, -33, 16], draw(c, [a, b, d], blink) {
    shape(c, 'M26,-30C6,-54 -30,-66 -76,-54C-58,-46 -44,-30 -38,-10L-10,-26Z', a); shape(c, 'M22,34C2,56 -30,68 -76,56C-58,48 -44,32 -38,10L-10,26Z', a); line(c, 'M18,-36C0,-52 -30,-60 -66,-54M14,40C-2,54 -30,62 -66,56', b, 3);
    shape(c, 'M-38,-10C-50,-17 -60,-20 -70,-18C-65,-6 -65,6 -70,18C-60,20 -50,17 -38,10Z', b); line(c, 'M-46,-6L-62,-9M-47,0L-64,0M-46,6L-62,9', shade(b, -0.3), 2.2);
    hull(c, 'M54,4C46,-24 18,-42 -8,-38C-30,-34 -42,-14 -44,0C-42,16 -28,36 -6,40C20,43 48,26 54,4Z', a, () => { scales(c, b, 14, 2.4); shape(c, 'M26,-50C20,-16 22,20 34,50L90,50L90,-50Z', b, 0); shape(c, 'M60,-16C46,-14 36,-20 30,-34L50,-50L80,-20Z', d, 0); line(c, 'M20,-12C24,0 24,8 20,18', d, 4); });
    dot(c, 20, -31, 7, d, 2.4); dot(c, 20, -31, 2.6, '#7fc4ff'); eye(c, 35, -7, 7, { iris: '#ffb347', blink }); shape(c, 'M47,3C54,1 59,4 57,7C59,11 53,13 47,11Z', d, 2.4);
    shape(c, 'M16,4C6,2 -8,8 -16,20C-4,24 10,20 18,12Z', b, 3);
  } },
  seahorse: { upright: true, top: [6, -56, -2], draw(c, [a, b, d], blink) {
    shape(c, 'M-18,-8C-34,-14 -42,-2 -40,14C-32,16 -24,14 -18,10Z', d, 3); line(c, 'M-20,-2L-36,-2M-20,4L-37,7', b, 2);
    tube(c, 'M4,46C10,66 -4,78 -16,72C-26,64 -16,52 -8,60', a, 7);
    hull(c, 'M54,-34C40,-38 34,-42 26,-47C10,-60 -14,-52 -15,-31C-15,-14 -28,-2 -20,18C-14,34 -4,38 -2,54L10,54C12,42 27,28 23,8C20,-6 12,-12 18,-21C26,-25 40,-25 54,-26Z', a, () => { line(c, 'M-34,-12L30,-12M-36,-2L34,-2M-36,8L34,8M-34,18L34,18M-30,28L30,28M-26,38L26,38M-22,47L22,47M-20,-22L14,-19', b, 2.6); spots(c, 26, [-24, -56, 26, 48], 1.8, d); shape(c, 'M30,-6C10,-2 8,22 22,34L44,20Z', d, 0); });
    shape(c, 'M-8,-49L-12,-62L-3,-57L2,-68L8,-56L16,-60L13,-48Z', b, 2.8); line(c, 'M50,-30L55,-30', INK, 2.4); eye(c, 13, -35, 6.6, { iris: d, blink });
  } },
  jelly: { upright: true, top: [0, -48, -8], draw(c, [a, b, d]) {
    c.globalAlpha = 0.85; for (const [x, s, l] of [[-18, 1, 62], [-6, -1, 72], [7, 1, 74], [19, -1, 60]]) line(c, `M${x},2C${x + 14 * s},20 ${x - 14 * s},38 ${x + 7 * s},${l}`, d, 7);
    for (let i = 0; i < 13; i++) { const x = -42 + i * 7; line(c, `M${x},10C${x + 3},20 ${x - 4},28 ${x + (i % 2 ? 2 : -2)},${30 + (i * 5) % 11}`, a, 1.8); } c.globalAlpha = 1;
    hull(c, 'M-50,10C-56,-22 -34,-50 0,-50C34,-50 56,-22 50,10C44,18 36,10 28,15C20,20 10,11 0,16C-10,11 -20,20 -28,15C-36,10 -44,18 -50,10Z', a, () => { oval(c, -14, -30, 20, 11, d, 0, -0.4); for (const [x, y, r] of [[-22, -16, 0.4], [-7, -25, 0.1], [9, -25, -0.1], [24, -16, -0.4]]) { c.save(); c.translate(x, y); c.rotate(r); c.lineWidth = 5; c.strokeStyle = b; c.beginPath(); c.ellipse(0, 0, 6, 8, 0, 2.4, 7); c.stroke(); c.restore(); } line(c, 'M-34,8L-26,-4M-12,8L-9,-6M12,8L9,-6M34,8L26,-4', shade(a, 0.5), 1.8); }, 3.2);
  } },
  shrimp: { top: [26, -36, 16], draw(c, [a, b, d], blink) {
    line(c, 'M46,-20C76,-34 80,4 52,34M44,-22C70,-50 40,-62 -6,-64', d, 2.4);
    for (const [i, x] of [34, 24, 14, 4].entries()) line(c, `M${x},0C${x + 6},12 ${x + 2},20 ${x + 8 - i},28`, d, 3.2);
    for (const [x, y] of [[-10, 8], [-20, 14], [-28, 22]]) shape(c, `M${x + 5},${y - 4}C${x + 12},${y + 8} ${x + 8},${y + 16} ${x + 2},${y + 18}C${x - 4},${y + 12} ${x - 4},${y + 4} ${x - 3},${y}Z`, b, 2.4);
    shape(c, 'M-34,28C-50,30 -60,42 -58,54C-46,56 -34,48 -28,36ZM-30,34C-34,48 -28,60 -18,64C-12,54 -16,42 -24,32Z', d, 3);
    hull(c, 'M56,-26C46,-30 38,-34 30,-36C6,-44 -20,-38 -34,-20C-46,-4 -46,20 -32,38C-24,34 -20,28 -20,24C-18,14 -8,8 4,8C22,8 40,4 48,-8L46,-16Z', a, () => { line(c, 'M8,-46C0,-26 2,-6 10,12', shade(a, -0.45), 3); line(c, 'M-10,-44C-14,-24 -10,-6 -2,10M-28,-34C-26,-18 -20,-4 -12,10M-46,-16C-36,-8 -28,2 -20,14M-50,6C-40,8 -30,14 -20,22', shade(a, -0.3), 2.4); spots(c, 22, [-40, -40, 44, 20], 1.6, d); });
    dot(c, -8, -10, 3.4, '#5b2430'); line(c, 'M36,-24L42,-30', INK, 4); bead(c, 44, -32, 5.4, blink);
  } },
  horseshoe: { top: [6, -38, -4], long: true, draw(c, [a, b, d], blink) {
    shape(c, 'M-54,2L-112,16L-54,14Z', d, 3); for (const x of [-10, 4, 18, 32]) line(c, `M${x},10C${x + 5},18 ${x + 5},22 ${x + 1},27`, INK, 4.4);
    hull(c, 'M-24,-14C-44,-16 -60,-2 -64,12C-50,20 -34,20 -22,16Z', b, () => line(c, 'M-30,-14C-36,-4 -36,6 -32,18', d, 3)); shape(c, 'M-34,-15L-41,-24L-42,-13ZM-46,-10L-55,-17L-54,-4Z', d, 2.4);
    hull(c, 'M56,18C58,-14 32,-36 0,-36C-22,-34 -34,-16 -38,12C-28,20 44,26 56,18Z', a, () => { line(c, 'M52,14C44,-8 26,-22 4,-24C-10,-22 -20,-10 -26,10', b, 4); line(c, 'M-40,16C0,22 40,22 60,14', d, 5); spots(c, 14, [-26, -30, 46, 10], 1.7, d); });
    shape(c, 'M4,-15C10,-22 22,-20 26,-12C20,-8 10,-9 4,-15Z', d, 2.6); if (!blink) dot(c, 18, -15, 2.4, BONE);
  } },
  conch: { top: [-6, -40, -10], draw(c, [a, b, d], blink) {
    shape(c, 'M-34,26C-10,18 24,16 46,24C58,30 52,38 38,38L-26,38C-38,38 -42,30 -34,26Z', shade(d, 0.3)); shape(c, 'M-40,28L-56,34L-38,40Z', d, 3);
    for (const [x, y] of [[50, 2], [62, 8]]) { tube(c, `M42,24C46,16 ${x - 3},14 ${x},${y}`, shade(d, 0.3), 3.6); eye(c, x, y - 3, 5, { iris: '#ffc94d', blink }); }
    hull(c, 'M46,14C48,-6 38,-22 22,-28L18,-36L6,-32L-2,-40L-12,-32L-22,-34L-26,-24L-36,-22L-40,-12L-62,-6L-46,4C-36,20 -8,32 18,32C34,32 44,26 46,14Z', a, () => { line(c, 'M44,-4C20,-16 -20,-14 -54,0M46,8C20,0 -10,2 -40,16', b, 5); line(c, 'M22,-28C10,-22 0,-20 -8,-20M-12,-32C-18,-24 -26,-20 -38,-14', shade(a, -0.45), 2.6); shape(c, 'M56,-12C36,-8 20,8 14,36L60,40Z', b, 0); shape(c, 'M56,0C42,2 30,14 26,36L60,40Z', d, 0); });
  } },
  bluegill: { top: [16, -34, 14], draw(c, [a, b, d], blink) {
    shape(c, 'M-40,-8C-52,-14 -60,-26 -72,-28C-66,-10 -66,10 -72,28C-60,26 -52,14 -40,9Z', d); shape(c, 'M22,-32L14,-48L6,-40L0,-52L-8,-42L-14,-50L-20,-38C-32,-40 -40,-26 -40,-14L-10,-22Z', d); shape(c, 'M0,30C-8,44 -24,44 -36,32C-40,24 -38,16 -36,10Z', d);
    hull(c, 'M54,4C48,-20 26,-37 0,-35C-24,-32 -36,-14 -46,-8L-46,9C-36,14 -24,34 2,37C28,39 48,26 54,4Z', a, () => { shape(c, 'M70,10C40,8 24,14 4,40L40,60L80,40Z', b, 0); for (const x of [-34, -20, -6, 8]) line(c, `M${x + 4},-44C${x},-20 ${x},0 ${x + 4},26`, shade(a, -0.32), 6); line(c, 'M52,14C40,14 30,18 22,26M54,6C44,4 36,6 28,12', '#6fb3e8', 2.6); });
    oval(c, 9, -5, 8, 6, INK, 0, 0.2); eye(c, 32, -8, 8, { iris: '#c9573a', blink }); line(c, 'M54,6C50,9 46,9 43,8', INK, 3); shape(c, 'M12,8C2,8 -10,16 -16,26C-4,28 10,22 16,14Z', shade(b, 0.25), 3);
  } },
  stonecrab: { top: [-2, -29, 0], long: true, draw(c, [a, b, d], blink) {
    for (const s of [-1, 1]) for (const [i, x] of [16, 27, 37].entries()) tube(c, `M${x * s},14C${(x + 12) * s},${10 + i} ${(x + 16) * s},${20 + i} ${(x + 13 + i * 3) * s},36`, d, 4.4);
    for (const s of [-1, 1]) { c.save(); c.scale(s, 1); if (s < 0) c.translate(-3, 2); tube(c, 'M38,-4C52,-4 58,-10 60,-18', a, 9); hull(c, 'M48,-20C44,-38 58,-52 74,-50C84,-46 86,-28 78,-16C68,-10 52,-10 48,-20Z', d, () => spots(c, 14, [48, -46, 84, -12], 1.7, b)); shape(c, 'M56,-46C56,-60 66,-70 76,-70C70,-62 70,-56 74,-49ZM76,-49C84,-54 88,-62 86,-70C96,-60 94,-46 82,-39Z', '#241a1c', 3); c.restore(); }
    for (const x of [-14, 14]) { line(c, `M${x},-18L${x * 1.1},-29`, INK, 7); eye(c, x * 1.1, -31, 6, { iris: '#ffd27a', blink }); }
    hull(c, 'M-50,-2C-48,-20 -26,-26 0,-26C26,-26 48,-20 50,-2C48,16 26,27 0,27C-26,27 -48,16 -50,-2Z', a, () => { spots(c, 60, [-48, -24, 48, 26], 2, b); shape(c, 'M-60,18C-20,28 20,28 60,18L60,40L-60,40Z', b, 0); line(c, 'M-22,-6C-14,2 -14,8 -20,14M22,-6C14,2 14,8 20,14', shade(a, -0.45), 3); }); line(c, 'M-8,17C-3,20 3,20 8,17', INK, 3);
  } },
  lobster: { top: [24, -26, 8], long: true, draw(c, [a, b, d], blink) {
    tube(c, 'M50,-10C84,-26 88,-54 40,-66C10,-72 -30,-70 -66,-58', d, 2.6);
    for (const [i, x] of [38, 26, 14, 2].entries()) tube(c, `M${x},10C${x + 14},14 ${x + 14},22 ${x + 9 - i * 3},36`, i % 2 ? d : a, 3);
    for (const p of ['M-62,-2C-78,-14 -92,-14 -100,-6C-94,4 -80,8 -64,8Z', 'M-64,4C-80,4 -96,10 -100,20C-90,26 -74,22 -60,12Z', 'M-60,8C-70,18 -78,30 -74,38C-62,38 -54,24 -52,12Z']) shape(c, p, d, 3);
    hull(c, 'M6,-22C-20,-28 -50,-20 -66,-4L-64,12C-46,10 -22,18 6,16Z', a, () => { line(c, 'M-6,-30C-12,-14 -12,4 -8,22M-22,-30C-28,-12 -28,4 -24,22M-38,-26C-44,-10 -44,4 -40,20M-53,-20C-58,-6 -58,6 -55,16', INK, 2.8); for (const x of [-14, -46]) dot(c, x, -6, 4.6, b, 1.6); });
    hull(c, 'M54,-4C50,-20 26,-28 0,-24C-8,-10 -8,8 0,19C24,22 50,14 54,-4Z', a, () => { line(c, 'M20,-30C12,-14 12,6 18,24', shade(a, -0.5), 3); spots(c, 16, [0, -20, 48, 14], 2, b); });
    shape(c, 'M36,-20C44,-34 52,-36 58,-34C52,-28 50,-20 48,-13Z', b, 3); line(c, 'M44,-10L50,-17', INK, 5); bead(c, 52, -18, 5.6, blink); tube(c, 'M52,-4C76,-12 100,-10 118,8', d, 4); tube(c, 'M50,2C60,6 66,4 72,10', b, 2);
  } },
  stingray: { top: [22, -28, 16], long: true, draw(c, [a, b, d], blink) {
    tube(c, 'M-40,2C-64,-6 -82,10 -112,0', d, 3.6); shape(c, 'M-62,-2L-76,-12L-70,1Z', BONE, 2.4);
    shape(c, 'M-34,4C-46,8 -52,16 -50,22C-40,22 -32,16 -26,10Z', d, 3);
    hull(c, 'M60,2C46,-10 28,-20 8,-50C-2,-38 -22,-14 -48,0C-30,10 -14,18 2,40C18,24 44,14 60,2Z', a, () => { shape(c, 'M60,2C46,10 20,18 2,44L80,44Z', b, 0); line(c, 'M50,2C28,-4 0,-2 -44,0', shade(a, 0.3), 4); spots(c, 26, [-34, -34, 42, 22], 1.8, d); });
    for (const [x, y] of [[33, -10], [35, 7]]) { oval(c, x - 9, y, 4.6, 3, INK, 0); dot(c, x, y, 7, a, 2.6); eye(c, x + 1, y, 5, { iris: '#ffdf8a', blink }); }
  } },
  softshell: { top: [54, -21, 10], long: true, draw(c, [a, b, d], blink) {
    const foot = (p) => { shape(c, p, d, 3.2); };
    foot('M20,-8C30,-22 24,-34 12,-38C4,-32 6,-18 8,-8Z'); foot('M-36,6C-50,4 -66,12 -68,22C-56,28 -40,22 -30,12Z');
    hull(c, 'M34,-8C44,-14 52,-20 62,-18C70,-16 74,-13 90,-13L90,-6C78,-5 72,3 62,5C50,8 42,10 32,10Z', d, () => { line(c, 'M30,-2C46,-6 56,-8 66,-9M36,6C48,4 58,2 68,-2', b, 3); });
    line(c, 'M87,-10L91,-9', INK, 2.4); eye(c, 64, -11, 4.8, { iris: '#ffd75e', blink }); line(c, 'M78,-4C70,0 66,1 60,1', INK, 2.4);
    hull(c, 'M-52,8C-52,-16 -18,-28 8,-25C30,-23 42,-10 43,3C32,16 -30,20 -52,8Z', a, () => { for (const [x, y, r] of [[-28, -8, 8], [-8, -14, 9], [14, -12, 8], [28, -2, 6], [2, 1, 6], [-18, 4, 6], [-38, 4, 5]]) { dot(c, x, y, r, shade(d, -0.1)); dot(c, x, y, r * 0.45, a); } line(c, 'M-60,12C-30,24 30,18 50,4', b, 5); });
    foot('M22,8C28,22 18,36 4,40C-6,36 -2,20 6,10Z'); line(c, 'M2,38L0,45M8,38L8,45M14,34L16,41', BONE, 3);
  } },
  burrfish: { top: [0, -43, -2], draw(c, [a, b, d], blink) {
    shape(c, 'M-38,-7C-48,-10 -56,-16 -62,-14C-60,-4 -60,4 -62,14C-56,16 -48,10 -38,8Z', a); shape(c, 'M-24,-28C-32,-42 -44,-38 -44,-28C-40,-20 -34,-18 -30,-16Z', a, 3);
    for (let i = 0; i < 15; i++) { const t = -2.9 + i * 0.42; if (Math.abs(t) < 0.5) continue; const x = Math.cos(t), y = Math.sin(t); shape(c, `M${x * 38 - y * 5},${y * 38 + x * 5}L${x * 55},${y * 55}L${x * 38 + y * 5},${y * 38 - x * 5}Z`, d, 2.6); }
    hull(c, 'M46,6C46,-24 24,-42 0,-42C-26,-42 -42,-24 -42,0C-42,26 -24,43 2,43C28,43 46,28 46,6Z', a, () => { shape(c, 'M-60,20C-20,26 20,26 60,14L60,60L-60,60Z', d, 0); line(c, 'M34,-34C10,-34 -20,-30 -46,-14M40,-22C12,-24 -20,-18 -46,-2M10,-10C-10,-10 -28,-4 -44,8M8,4C-10,4 -26,10 -38,18', b, 4.4); });
    for (const [x, y] of [[-20, -8], [-4, -22], [-18, 14], [2, 22], [14, -30], [-30, 26], [18, 32]]) shape(c, `M${x - 4},${y - 4}L${x - 13},${y - 1}L${x - 4},${y + 4}Z`, d, 2.2);
    eye(c, 24, -11, 11.5, { iris: '#8fd694', blink }); shape(c, 'M40,5C48,3 52,7 49,10C52,14 46,17 40,15Z', shade(d, -0.15), 2.8); shape(c, 'M6,8C-4,2 -14,8 -16,18C-8,24 2,22 8,16Z', shade(a, 0.25), 3);
  } },
  bonnethead: { top: [48, -20, 8], long: true, draw(c, [a, b, d], blink) {
    shape(c, 'M-62,-4C-74,-14 -80,-32 -98,-42C-94,-22 -90,-6 -84,2C-90,8 -92,16 -90,22C-80,20 -70,10 -62,5Z', a); shape(c, 'M18,-16C10,-32 0,-44 -14,-46C-12,-34 -14,-24 -18,-14Z', d); shape(c, 'M-38,-10L-52,-20L-50,-7ZM-36,9L-50,18L-48,6Z', d, 3); shape(c, 'M22,14C18,26 8,36 -4,40C-6,30 0,20 6,12Z', shade(d, -0.3));
    hull(c, 'M62,2C54,-14 40,-19 20,-20C-10,-22 -42,-10 -64,-5L-64,5C-42,10 -10,21 20,18C42,16 56,12 62,2Z', a, () => { shape(c, 'M-70,6C-20,10 20,6 70,2L70,40L-70,40Z', b, 0); spots(c, 20, [-46, -16, 40, 0], 1.6, d); line(c, 'M26,-8L23,6M33,-8L30,6M40,-7L37,5', shade(a, -0.5), 2.6); });
    hull(c, 'M42,0C48,-13 64,-19 82,-16C98,-12 104,-4 103,1C101,8 90,12 74,13C58,14 46,10 42,0Z', a, () => { shape(c, 'M40,6C60,8 80,8 100,2L100,30L40,30Z', b, 0); spots(c, 8, [56, -13, 96, -3], 1.5, d); });
    eye(c, 82, -7, 4.8, { iris: '#f0e6b0', slit: 0.34, blink }); line(c, 'M88,9C80,12 72,12 66,9', INK, 2.8);
    shape(c, 'M20,8C20,24 8,40 -10,46C-12,34 -4,18 4,8Z', d);
  } },
  alligator: { top: [54, -25, 10], long: true, draw(c, [a, b, d], blink) {
    const leg = (x, y, col) => { shape(c, `M${x - 9},${y}C${x - 12},${y + 14} ${x - 4},${y + 18} ${x - 4},${y + 24}L${x + 13},${y + 25}C${x + 12},${y + 18} ${x + 10},${y + 10} ${x + 10},${y}Z`, col, 3.2); line(c, `M${x + 3},${y + 24}l-1,-5M${x + 8},${y + 24}l-1,-5`, BONE, 2.2); };
    leg(34, 6, shade(a, -0.4)); leg(-32, 6, shade(a, -0.4));
    for (let i = 0; i < 13; i++) { const x = -106 + i * 11.4, y = -15 - Math.sin(Math.max(0, x + 80) / 112 * Math.PI) * 9 + (x < -80 ? 1 : 0); shape(c, `M${x - 6},${y + 8}L${x - 4},${y - 5}L${x + 6},${y + 7}Z`, d, 2.4); }
    shape(c, 'M56,4C74,14 98,14 112,8L108,2L58,-4Z', b, 3); for (let i = 0; i < 6; i++) shape(c, `M${66 + i * 7.4},5l3,-7l3,7Z`, BONE, 1.6);
    hull(c, 'M118,-3C114,-12 98,-11 72,-13C62,-26 46,-26 38,-17C14,-26 -22,-24 -46,-12C-74,-5 -98,-10 -122,-22C-110,2 -78,15 -46,17C-16,26 22,24 44,15C56,14 60,8 66,5C86,9 114,8 118,-3Z', a, () => { shape(c, 'M-130,2C-60,22 10,14 44,8L60,60L-130,60Z', b, 0); c.globalAlpha = 0.6; for (let x = -96; x < 40; x += 16) line(c, `M${x},-34L${x + 5},30`, d, 3.6); c.globalAlpha = 1; for (let y = -14; y < 6; y += 8) for (let x = -56; x < 34; x += 12) oval(c, x + (y % 16 ? 5 : 0), y, 4, 2.4, shade(a, 0.22)); });
    for (let i = 0; i < 6; i++) shape(c, `M${70 + i * 7.6},5l3,7l3,-7Z`, BONE, 1.6);
    oval(c, 109, -11, 5, 3.4, a, 2.4); dot(c, 110, -11.5, 1.5, INK); dot(c, 55, -20, 8.6, a, 3); eye(c, 56, -21, 6, { iris: '#ffd84d', slit: 0.24, blink });
    leg(26, 12, a); leg(-42, 10, a);
  } },
  bass: { top: [18, -28, 8], long: true, draw(c, [a, b, d], blink) {
    shape(c, 'M-52,-7C-64,-14 -72,-28 -88,-32C-80,-12 -80,12 -88,30C-72,28 -62,14 -52,8Z', a); line(c, 'M-60,-6L-78,-18M-62,0L-80,0M-60,6L-78,17', d, 2.4);
    shape(c, 'M18,-26L12,-42L4,-33L-2,-44L-8,-32L-14,-38L-16,-24Z', d); shape(c, 'M-16,-25C-22,-44 -40,-42 -46,-32L-42,-12Z', d); shape(c, 'M-18,20C-22,34 -38,36 -44,28L-40,10Z', d);
    hull(c, 'M66,2C58,-12 38,-28 8,-28C-20,-27 -40,-12 -58,-7L-58,8C-40,11 -20,24 8,27C34,29 54,24 64,14Z', a, () => { shape(c, 'M-70,14C-30,12 20,14 70,4L70,50L-70,50Z', b, 0); for (let i = 0; i < 10; i++) oval(c, 34 - i * 10, 1 + (i % 2) * 2, 7.6, 5.4 - i * 0.2, d); scales(c, shade(a, -0.22), 12, 1.6); });
    shape(c, 'M67,1C56,2 44,6 34,14C44,24 58,22 66,13Z', b, 3.2); line(c, 'M67,2C54,2 42,7 33,14', INK, 3.6); eye(c, 40, -9, 7.6, { iris: '#e0b54a', blink }); line(c, 'M20,-18C12,-6 14,10 22,20', shade(a, -0.5), 2.8);
    shape(c, 'M14,6C4,6 -8,14 -12,24C0,26 12,20 18,13Z', shade(b, -0.12), 3);
  } },
  gar: { top: [44, -15, 6], long: true, draw(c, [a, b, d], blink) {
    shape(c, 'M-76,-7C-90,-18 -110,-16 -116,0C-112,16 -92,18 -76,9Z', a); spots(c, 9, [-110, -12, -80, 12], 3, d); shape(c, 'M-40,-14C-44,-32 -58,-36 -68,-28L-66,-8ZM-40,14C-46,30 -58,34 -68,26L-66,8Z', b, 3.2); spots(c, 8, [-64, -28, -46, 26], 2.4, d);
    shape(c, 'M4,16C0,26 -10,30 -16,26L-10,14Z', b, 3);
    hull(c, 'M124,-1C108,-6 86,-7 68,-9C46,-19 -6,-20 -46,-15L-80,-8L-80,10L-46,16C-6,21 44,20 66,12C86,8 108,7 124,4Z', a, () => { shape(c, 'M-90,8C-30,14 40,10 130,2L130,40L-90,40Z', b, 0); line(c, Array.from({ length: 24 }, (_, i) => `M${-96 + i * 9},-24l14,48`).join(''), shade(a, -0.22), 1.6); for (const [x, y, r] of [[-66, -2, 5], [-50, -8, 5.4], [-34, -2, 5], [-18, -11, 5], [-2, -3, 5.6], [14, -11, 4.6], [28, -3, 4.8], [-58, 7, 4], [-24, 8, 4], [6, 8, 4], [54, -9, 3], [76, -3, 2.6], [94, -2, 2]]) dot(c, x, y, r, d); });
    line(c, 'M123,2C100,2 80,3 62,6', INK, 2.8); line(c, Array.from({ length: 7 }, (_, i) => `M${78 + i * 6.4},2l1.6,4`).join(''), BONE, 2.2); eye(c, 58, -5, 5.4, { iris: '#f0c75a', blink }); shape(c, 'M34,6C26,8 18,14 16,22C26,24 34,18 38,12Z', b, 3);
  } },
  goliath: { top: [6, -40, 0], long: true, draw(c, [a, b, d], blink) {
    shape(c, 'M-48,-10C-64,-22 -84,-18 -88,2C-86,22 -64,26 -48,12Z', a); spots(c, 14, [-82, -14, -56, 16], 2.2, b);
    shape(c, 'M22,-34L14,-50L6,-42L-2,-54L-10,-43L-18,-50L-22,-40C-36,-46 -48,-30 -48,-16L-10,-26Z', a); shape(c, 'M-10,34C-16,48 -36,46 -44,30L-40,14Z', a);
    hull(c, 'M66,12C66,-6 50,-20 34,-29C12,-46 -24,-42 -44,-16L-54,-6L-54,10C-42,22 -22,40 10,41C40,41 64,32 66,12Z', a, () => { shape(c, 'M-60,26C-10,40 30,36 70,20L70,60L-60,60Z', d, 0); c.globalAlpha = 0.4; for (const x of [-40, -20, 0, 20]) line(c, `M${x + 8},-52C${x - 4},-20 ${x + 6},10 ${x - 2},44`, b, 8); c.globalAlpha = 1; spots(c, 70, [-48, -38, 62, 30], 2.4, b); });
    line(c, 'M68,11C56,12 44,16 36,24', INK, 4); shape(c, 'M66,14C58,26 48,30 38,27C46,20 56,15 66,14Z', d, 3); eye(c, 38, -11, 6.4, { iris: '#e7c96f', blink }); line(c, 'M18,-20C8,-6 8,14 20,28', shade(a, -0.5), 3); shape(c, 'M10,10C-4,4 -20,12 -22,26C-10,34 6,28 14,20Z', d, 3.2); spots(c, 6, [-16, 12, 6, 26], 1.8, b);
  } },
  moray: { top: [58, -22, 10], long: true, draw(c, [a, b, d], blink) {
    shape(c, 'M46,-14C30,-26 0,-32 -28,-28C-58,-24 -90,-20 -106,2L-70,4L10,6Z', d); line(c, Array.from({ length: 12 }, (_, i) => `M${34 - i * 11},${-18 - Math.sin(i / 4) * 4}l-4,-7`).join(''), shade(d, -0.4), 2);
    hull(c, 'M92,-9C86,-20 66,-24 46,-17C20,-8 -8,-26 -40,-20C-66,-14 -88,-4 -110,4C-88,14 -62,16 -38,12C-10,8 16,24 44,20C60,18 68,14 72,7L66,1L92,-4Z', a, () => { shape(c, 'M-120,8C-60,14 0,8 80,18L80,50L-120,50Z', b, 0); spots(c, 40, [-90, -20, 80, 16], 1.6, d); });
    shape(c, 'M66,1C78,-1 86,-2 92,-3C92,8 82,14 66,13Z', '#7a2a35', 3); shape(c, 'M66,8C76,9 84,8 90,5C88,14 76,19 62,17Z', a, 3); for (const x of [72, 78, 84]) shape(c, `M${x},-1l2,6l2,-6Z`, BONE, 1.4);
    eye(c, 72, -12, 5.2, { iris: '#bfe3ff', blink }); oval(c, 36, 0, 4.4, 5.4, INK); tube(c, 'M88,-9L93,-14', b, 1.4);
  } },
  lionfish: { top: [28, -27, 14], draw(c, [a, b, d], blink) {
    const spine = (x, y, tx, ty) => { line(c, `M${x},${y}L${tx},${ty}`, INK, 6.4); line(c, `M${x},${y}L${tx},${ty}`, a, 2.8); const m = (t) => [x + (tx - x) * t, y + (ty - y) * t]; for (const t of [0.3, 0.55, 0.8]) { const [p, q] = m(t), [r, s] = m(t + 0.1); line(c, `M${p},${q}L${r},${s}`, b, 3); } };
    for (const [x, tx, ty] of [[26, 34, -58], [17, 20, -68], [8, 5, -72], [-1, -10, -70], [-10, -25, -64], [-18, -38, -54]]) spine(x, -20, tx, ty);
    shape(c, 'M-42,-7C-54,-14 -62,-24 -76,-24C-70,-8 -70,10 -76,26C-62,24 -54,14 -42,8Z', a); line(c, 'M-52,-10L-54,12M-61,-15L-63,17M-69,-18L-70,19', b, 3); shape(c, 'M-22,-20C-32,-34 -44,-30 -44,-8Z', a, 3); shape(c, 'M-20,20C-30,36 -44,32 -44,8Z', a, 3);
    hull(c, 'M56,4C50,-14 32,-26 8,-25C-14,-24 -34,-12 -48,-7L-48,8C-34,12 -14,24 8,26C34,27 52,18 56,4Z', a, () => { for (const [x, w] of [[-40, 4], [-31, 3], [-22, 5.4], [-12, 3], [-2, 6], [9, 3], [18, 5], [29, 3.4], [44, 3.4]]) line(c, `M${x + 3},-40C${x - 4},-14 ${x + 6},10 ${x},40`, b, w); });
    for (const [tx, ty] of [[-30, 6], [-34, 20], [-28, 35], [-16, 47], [0, 54], [15, 52]]) spine(12, 8, tx, ty);
    line(c, 'M30,-20C26,-32 32,-38 38,-40', b, 4); eye(c, 34, -7, 7, { iris: d, blink }); line(c, 'M56,6C50,11 44,12 39,10', INK, 3.2); line(c, 'M44,15L46,22M38,16L38,23', b, 3.2);
  } },
  octopus: { upright: true, top: [-6, -66, -10], draw(c, [a, b, d], blink) {
    const arm = (p, col, dots) => { tube(c, p, col, 9); for (const [x, y] of dots) dot(c, x, y, 2.3, b); };
    arm('M-14,2C-40,8 -60,24 -58,46C-54,60 -40,56 -42,46', shade(a, -0.3), []); arm('M14,2C40,8 62,22 62,44C58,60 44,56 46,46', shade(a, -0.3), []);
    arm('M-8,6C-28,22 -44,40 -36,62C-28,74 -16,64 -24,56', a, [[-24, 24], [-31, 36], [-35, 48], [-31, 61]]); arm('M8,6C26,20 42,40 36,62C28,74 16,66 23,57', a, [[24, 24], [32, 36], [35, 49], [30, 62]]);
    arm('M-2,8C-14,30 -14,52 -4,72', a, [[-9, 26], [-12, 39], [-11, 52]]); arm('M6,8C10,30 20,46 10,74', a, [[9, 24], [13, 38], [15, 50]]);
    hull(c, 'M-24,10C-36,0 -30,-12 -28,-20C-42,-44 -28,-70 -2,-70C26,-70 38,-46 24,-20C32,-10 32,4 22,12C8,20 -12,18 -24,10Z', a, () => { spots(c, 34, [-34, -66, 32, 8], 2.6, d); oval(c, -10, -52, 14, 9, shade(a, 0.22), 0, -0.5); shape(c, 'M-40,6C-10,16 10,16 40,4L40,30L-40,30Z', b, 0); });
    for (const x of [-9, 15]) { dot(c, x, -14, 9, a, 3); eye(c, x + 1, -15, 7, { iris: '#f6d66b', slit: -0.24, blink }); } line(c, 'M0,2C4,5 9,5 13,2', INK, 2.8);
  } },
  dolphin: { top: [44, -26, 14], long: true, draw(c, [a, b, d], blink) {
    shape(c, 'M-70,-2C-84,-10 -96,-26 -112,-26C-106,-12 -100,0 -96,4C-102,10 -106,18 -104,26C-92,24 -80,14 -70,8Z', d); shape(c, 'M10,-26C2,-38 -10,-50 -28,-52C-20,-40 -22,-30 -26,-20Z', d); shape(c, 'M20,14C14,28 4,38 -8,40C-10,30 -2,18 6,10Z', shade(d, -0.3));
    hull(c, 'M96,4C92,-2 82,-5 70,-6C58,-24 28,-31 2,-28C-30,-24 -56,-8 -78,-2L-76,8C-50,10 -22,24 10,24C40,24 60,19 70,13C84,14 95,11 96,4Z', a, () => { shape(c, 'M-90,10C-40,8 20,18 48,8C60,2 80,4 100,5L100,50L-90,50Z', b, 0); shape(c, 'M70,-30C40,-34 -10,-36 -50,-14C-10,-20 30,-20 56,-12Z', d, 0); });
    line(c, 'M95,5C82,5 70,6 60,2', INK, 3); eye(c, 51, -4, 4.8, { iris: '#3a2c28', blink }); line(c, 'M40,3C44,1 46,-1 47,-2', d, 2.4); shape(c, 'M28,12C28,28 16,42 0,46C-4,36 4,20 12,10Z', d);
  } },
};

// Everyone is an individual: a bit longer, a bit rounder.
const stretch = (g, upright) => { const long = 0.93 + 0.14 * g.length / 100, fat = 0.88 + 0.24 * g.heft / 100; return upright ? [fat, long] : [long, fat]; };

/** Draw an animal at the origin. opts: blink, hat */
export function drawCreature(ctx, genes, { blink = false, hat = false } = {}) {
  const k = ANIMALS[genes.species] ?? ANIMALS.manatee;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.scale(...stretch(genes, k.upright));
  k.draw(ctx, toneOf(genes), blink);
  if (hat) { // straw, from a gift shop
    ctx.translate(k.top[0], k.top[1]); ctx.rotate(k.top[2] * Math.PI / 180);
    oval(ctx, 0, 1, 27, 6.5, '#e2bf6f', 3.2); shape(ctx, 'M-15,0C-15,-22 15,-22 15,0C6,4 -6,4 -15,0Z', '#f0d28a', 3.2); line(ctx, 'M-14.5,-4C-5,0 5,0 14.5,-4', '#ff6f91', 5); line(ctx, 'M-8,-13L8,-13', '#c99f4c', 1.8);
  }
  ctx.restore();
}

// ---- Sprites: draw once, then bend the picture. Cheap enough for forty of them. ----
const BOX = { w: 240, h: 264 }, LONG = { w: 328, h: 264 };
/** Room to draw one in. The long ones need more of it. */
export const boxOf = (genes) => (ANIMALS[genes.species]?.long ? LONG : BOX);
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

export function sprite(genes, scale, opts) {
  const box = boxOf(genes);
  return paint(box.w, box.h, scale, opts?.trim, (x) => { x.translate(box.w / 2, box.h / 2); drawCreature(x, genes, opts); });
}
// Most of a frame is empty water, and empty pixels cost as much to draw as full ones. A trimmed sprite keeps
// only the part with ink on it, and remembers where that sat (`at`) in the frame it was cut from (`full`).
const TRIM = 0.25; let scrap = null;
function paint(w, h, scale, trim, draw) {
  const W = Math.max(1, Math.ceil(w * scale)), H = Math.max(1, Math.ceil(h * scale)); let l = 0, t = 0, r = W, b = H;
  if (trim) { // sketch it small to find the edges
    const a = Math.ceil(w * TRIM), o = Math.ceil(h * TRIM), x = scrap ??= canvasOf(1, 1).getContext('2d', { willReadFrequently: true }); x.canvas.width = a; x.canvas.height = o;
    x.scale(TRIM, TRIM); draw(x); const { data } = x.getImageData(0, 0, a, o); l = a; t = o; r = b = 0;
    for (let i = 3, n = 0; i < data.length; i += 4, n++) if (data[i]) { const px = n % a, py = (n - px) / a; if (px < l) l = px; if (px >= r) r = px + 1; if (py < t) t = py; if (py >= b) b = py + 1; }
    const q = scale / TRIM; l = Math.max(0, Math.floor((l - 1) * q)); t = Math.max(0, Math.floor((t - 1) * q)); r = Math.min(W, Math.ceil((r + 1) * q)); b = Math.min(H, Math.ceil((b + 1) * q));
    if (r <= l || b <= t) { l = t = 0; r = W; b = H; }
  }
  const c = canvasOf(r - l, b - t), x = c.getContext('2d'); if (trim) { c.at = [l, t]; c.full = [W, H]; }
  x.translate(-l, -t); x.scale(scale, scale); draw(x); return c;
}

/** Draw a sprite bent along its length (or height, for the upright and the leafy).
    Each slice is sheared to meet the next one, so the ink line never steps. */
export function wave(ctx, img, w, h, { phase = 0, amp = 0, vertical = false, fromTop = false, slices = 9 } = {}) {
  const [iw, ih] = img.full ?? [img.width, img.height], [l, t] = img.at ?? [0, 0], r = l + img.width, u = t + img.height; // the frame, and where the ink is in it
  if (!amp) { ctx.drawImage(img, -w / 2 + w * l / iw, -h / 2 + h * t / ih, w * img.width / iw, h * img.height / ih); return; }
  const n = slices, m = ctx.getTransform(), a = m.a, b = m.b, c = m.c, d = m.d, e = m.e, f = m.f; // plain numbers: reading a matrix is slow
  const bend = vertical
    ? (t) => { const q = fromTop ? 1 - t : t; return Math.sin(phase - q * 2.6) * amp * q * q; } // q: 1 at the loose end
    : (t) => { const q = 1 - t; return Math.sin(phase - q * 3.4) * amp * (0.12 + q * q); };
  for (let i = 0, from = bend(0); i < n; i++) {
    const to = bend((i + 1) / n);
    if (vertical) {
      const y0 = -h / 2 + h * i / n, lean = (to - from) / (h / n), off = from - lean * y0;
      const y = Math.floor(ih * i / n), sy = Math.max(t, y), sh = Math.min(u, y + Math.ceil(ih / n) + 2) - sy;
      if (sh > 0) {
        ctx.setTransform(a, b, c + a * lean, d + b * lean, e + a * off, f + b * off);
        ctx.drawImage(img, 0, sy - t, img.width, sh, -w / 2 + w * l / iw, -h / 2 + h * sy / ih, w * img.width / iw, h * sh / ih);
      }
    } else {
      const x0 = -w / 2 + w * i / n, lean = (to - from) / (w / n), off = from - lean * x0;
      const x = Math.floor(iw * i / n), sx = Math.max(l, x), sw = Math.min(r, x + Math.ceil(iw / n) + 2) - sx;
      if (sw > 0) {
        ctx.setTransform(a + c * lean, b + d * lean, c, d, e + c * off, f + d * off);
        ctx.drawImage(img, sx - l, 0, sw, img.height, -w / 2 + w * sx / iw, -h / 2 + h * t / ih, w * sw / iw, h * img.height / ih);
      }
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
/** A portrait that fills its frame. */
export function thumb(genes, px, opts = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = canvasOf(px * dpr, px * dpr * 0.87), x = c.getContext('2d');
  const e = extent(genes, opts), k = Math.min(c.width * 0.94 / e.w, c.height * 0.94 / e.h);
  x.translate(c.width / 2, c.height / 2); x.scale(k, k); x.translate(-e.cx, -e.cy);
  drawCreature(x, genes, opts);
  return c;
}

// ---- Scenery. Origin is where it meets the sand; about 100-190 units tall. ----
const P = { green: '#7fae4b', deep: '#3f7f56', teal: '#2f958c', coral: '#e0614a', pink: '#ff7f9f', gold: '#e8b04a', bone: '#f3e6c4', wood: '#8a6446', violet: '#8567c4', grey: '#96a3a8', orange: '#f0893a' };

export const PLANT_ART = {
  grass: (c) => { for (let i = -5; i <= 5; i++) { const h = 84 + ((i * 37) % 60 + 60) % 60, x = i * 8; shape(c, `M${x - 5},2C${x - 8},-${h * 0.5} ${x + i * 3},-${h * 0.8} ${x + i * 5},-${h}C${x + i * 4 + 6},-${h * 0.7} ${x + 7},-${h * 0.4} ${x + 5},2Z`, i % 2 ? P.green : P.deep, 3); } },
  mangrove: (c) => {
    for (const [a, b, h] of [[-52, -30, 60], [-30, -16, 52], [-12, -4, 44], [14, 4, 44], [32, 16, 52], [54, 30, 60]]) tube(c, `M${a},2C${a},-${h * 0.6} ${b},-${h} 0,-${h + 12}`, P.wood, 5);
    tube(c, 'M0,-58C-4,-80 4,-96 0,-118M0,-90C10,-98 18,-104 26,-116', P.wood, 6);
    for (const [x, y, r, k] of [[-30, -118, -0.7, 1], [-14, -142, -0.3, 1.1], [8, -148, 0.2, 1.1], [30, -132, 0.7, 1], [44, -112, 1.2, 0.9], [-42, -96, -1.3, 0.9], [2, -116, 0, 0.9]]) { c.save(); c.translate(x, y); c.rotate(r); c.scale(k, k); shape(c, 'M0,16C-15,6 -13,-16 0,-24C13,-16 15,6 0,16Z', r > 0 ? P.green : P.deep, 3); line(c, 'M0,12L0,-16', shade(P.deep, -0.4), 1.8); c.restore(); }
  },
  fan: (c) => { tube(c, 'M0,0L0,-34', P.violet, 7); shape(c, 'M0,-24C-40,-34 -70,-74 -58,-112C-46,-108 -44,-128 -28,-134C-18,-124 -8,-146 4,-144C14,-134 26,-144 36,-130C50,-128 48,-112 60,-108C70,-72 38,-34 0,-24Z', P.violet); line(c, 'M0,-28L-44,-100M0,-28L-16,-124M0,-28L16,-130M0,-28L46,-98M-24,-66L-52,-82M24,-66L54,-78M-10,-76L-34,-116M12,-84L32,-116', shade(P.violet, 0.35), 2.8); },
  sargassum: (c) => { for (const [x, h, s] of [[-20, 128, -1], [16, 146, 1], [0, 172, -1]]) { line(c, `M${x * 0.5},0C${x - 14 * s},-${h * 0.35} ${x + 14 * s},-${h * 0.7} ${x},-${h}`, INK, 6.4); line(c, `M${x * 0.5},0C${x - 14 * s},-${h * 0.35} ${x + 14 * s},-${h * 0.7} ${x},-${h}`, '#8a6a2c', 2.6); for (let i = 1; i < 9; i++) { const y = -h * i / 8.6, q = i % 2 ? 1 : -1; shape(c, `M${x},${y}C${x + 8 * q},${y - 12} ${x + 22 * q},${y - 14} ${x + 30 * q},${y - 10}C${x + 22 * q},${y + 1} ${x + 10 * q},${y + 4} ${x},${y}Z`, i % 3 ? '#c39a3c' : '#a47c2c', 2.6); dot(c, x - 9 * q, y - 4, 5, '#e6c566', 2.4); } } },
  coontail: (c) => { for (const [a, h] of [[-0.42, 104], [-0.12, 142], [0.16, 128], [0.46, 98]]) { c.save(); c.rotate(a); line(c, `M0,0L0,-${h}`, INK, 5); for (let i = 1; i < 11; i++) { const y = -h * i / 10, w = 21 - i * 1.1; line(c, `M${-w},${y - 9}Q-6,${y + 3} 0,${y}Q6,${y + 3} ${w},${y - 9}`, INK, 6.4); line(c, `M${-w},${y - 9}Q-6,${y + 3} 0,${y}Q6,${y + 3} ${w},${y - 9}`, i % 2 ? P.teal : P.deep, 3.2); } c.restore(); } },
  anemone: (c) => { for (let i = -5; i <= 5; i++) { const x = i * 12, y = -98 + Math.abs(i) * 7; tube(c, `M${i * 6},-34C${i * 9},-60 ${i * 10 + 6},-66 ${x},${y}`, i % 2 ? '#d9c9a8' : '#efe2c6', 7); dot(c, x, y, 5.4, P.pink, 2.4); } shape(c, 'M-36,2C-30,-14 -40,-34 -36,-42C-20,-34 20,-34 36,-42C40,-34 30,-14 36,2Z', P.coral); },
};

export const DECOR_ART = {
  flamingo: (c) => { line(c, 'M-4,0L-4,-56M12,0L12,-56', INK, 6); line(c, 'M-4,0L-4,-56M12,0L12,-56', P.grey, 2.4); shape(c, 'M-46,-62C-40,-84 0,-92 24,-74C34,-64 28,-50 8,-48C-14,-46 -34,-50 -46,-62Z', P.pink); line(c, 'M-28,-62C-16,-56 0,-58 12,-66M-22,-70C-12,-66 -2,-68 6,-74', shade(P.pink, -0.35), 3); tube(c, 'M20,-70C46,-78 34,-104 22,-112C10,-124 22,-140 36,-134', P.pink, 7); shape(c, 'M28,-144C40,-148 50,-140 48,-130C44,-122 30,-124 27,-132Z', P.pink, 3); shape(c, 'M47,-137C58,-136 62,-126 58,-116C52,-120 48,-124 46,-128Z', BONE, 2.6); line(c, 'M59,-122L58,-117', INK, 4); dot(c, 39, -136, 2.4, INK); },
  cart: (c) => { c.save(); c.rotate(-0.09); line(c, 'M-34,-22L30,-22L42,-90', INK, 8); line(c, 'M-34,-22L30,-22L42,-90', P.grey, 3.4); shape(c, 'M-58,-92L42,-84L32,-38L-40,-38Z', shade(P.grey, -0.45)); line(c, 'M-54,-78L39,-72M-49,-64L36,-60M-45,-51L34,-49M-36,-90L-24,-38M-16,-88L-9,-38M4,-87L7,-38M24,-85L21,-38', P.grey, 2.8); tube(c, 'M36,-92L58,-96', P.coral, 6); for (const x of [-28, 26]) { dot(c, x, -9, 9, '#3b444a', 3.4); dot(c, x, -9, 3, P.grey); } c.restore(); shape(c, 'M-30,-84C-36,-100 -24,-112 -14,-104C-8,-114 6,-104 0,-86Z', P.green, 3); },
  zone: (c) => { line(c, 'M0,0L0,-60', INK, 12); line(c, 'M0,0L0,-60', P.wood, 6); c.save(); c.rotate(-0.06); shape(c, 'M-52,-134L52,-134L52,-52L-52,-52Z', '#f4efe0'); c.lineWidth = 4; c.strokeStyle = P.orange; c.strokeRect(-46, -128, 92, 70); c.fillStyle = INK; c.textAlign = 'center'; c.font = '700 21px "Barlow Condensed", sans-serif'; c.fillText('SLOW SPEED', 0, -108); shape(c, 'M28,-84C24,-94 -2,-96 -14,-88C-22,-88 -30,-94 -34,-86C-32,-80 -24,-80 -16,-80C-2,-74 24,-74 28,-84Z', P.grey, 2.4); c.fillStyle = INK; c.font = '700 14px "Barlow Condensed", sans-serif'; c.fillText('MANATEE ZONE', 0, -63); c.restore(); },
  trap: (c) => { shape(c, 'M-50,0L-46,-62L46,-62L50,0Z', '#3a4d4d'); line(c, Array.from({ length: 8 }, (_, i) => `M${-42 + i * 12},-62L${-45 + i * 13},0`).join('') + 'M-47,-46L47,-46M-48,-31L48,-31M-49,-16L49,-16', '#b8a56a', 2.6); shape(c, 'M-14,-8C-14,-34 14,-34 14,-8Z', INK, 2); line(c, 'M20,-62C26,-84 44,-82 42,-106', '#d9cba0', 3); shape(c, 'M30,-108L54,-108L52,-134L32,-134Z', P.coral, 3.4); shape(c, 'M31,-117L53,-117L53,-125L31,-125Z', BONE, 0); shape(c, 'M31,-108L53,-108L52,-134L32,-134Z', null, 3.4); },
  orange: (c) => { dot(c, 0, -50, 50, P.orange, 3.8); c.save(); c.beginPath(); c.arc(0, -50, 49, 0, TAU); c.clip(); spots(c, 34, [-44, -94, 44, -8], 1.9, shade(P.orange, -0.28)); oval(c, -18, -74, 15, 9, shade(P.orange, 0.4), 0, -0.5); c.restore(); shape(c, 'M-20,0L-20,-34L20,-34L20,0Z', '#2b2320'); shape(c, 'M-28,-34L28,-34L32,-46L-32,-46Z', BONE, 3); line(c, 'M-20,-36L-22,-44M-6,-36L-7,-44M8,-36L9,-44M21,-36L23,-44', P.coral, 5); shape(c, 'M2,-98C8,-116 28,-120 40,-112C34,-98 18,-94 2,-98Z', P.green, 3); line(c, 'M0,-98L-2,-108', INK, 5); },
  lighthouse: (c) => { shape(c, 'M-28,0L-18,-104L18,-104L28,0Z', BONE); for (const [y, w] of [[-22, 26], [-62, 22]]) shape(c, `M${-w},${y + 8}L${-w + 2},${y - 14}L${w - 2},${y - 14}L${w},${y + 8}Z`, P.coral, 0); shape(c, 'M-28,0L-18,-104L18,-104L28,0Z', null); shape(c, 'M-24,-104L24,-104L24,-111L-24,-111Z', '#3b444a', 3); shape(c, 'M-13,-111L-13,-132L13,-132L13,-111Z', '#ffe48a', 3); shape(c, 'M-18,-132L0,-150L18,-132Z', P.coral); shape(c, 'M-8,0L-8,-14C-8,-24 8,-24 8,-14L8,0Z', INK, 2); dot(c, 0, -84, 4.4, INK); },
  cone: (c) => { shape(c, 'M-38,0L-38,-10L38,-10L38,0Z', '#c9562a'); shape(c, 'M-26,-10L-6,-84C-4,-90 4,-90 6,-84L26,-10Z', P.orange); shape(c, 'M-19,-36L-13,-56L13,-56L19,-36Z', BONE, 3); },
  flipflop: (c) => { c.save(); c.rotate(-0.12); shape(c, 'M-58,0C-66,-14 -52,-24 -34,-20C-14,-16 6,-30 30,-28C54,-26 64,-10 54,0Z', P.teal); line(c, 'M-56,-3C-30,-8 20,-10 54,-4', BONE, 4); tube(c, 'M34,-22C26,-52 2,-50 -14,-20M34,-22C40,-48 24,-54 14,-46', P.pink, 5); c.restore(); },
  anchor: (c) => { c.save(); c.translate(0, -4); c.rotate(0.24); tube(c, 'M0,-92L0,-8', P.grey, 9); tube(c, 'M-26,-76L26,-76', P.wood, 8); tube(c, 'M-44,-36C-42,-8 -18,-4 0,-4C18,-4 42,-8 44,-36', P.grey, 9); dot(c, 0, -102, 10, null, 9); c.strokeStyle = P.grey; c.lineWidth = 4; c.beginPath(); c.arc(0, -102, 10, 0, TAU); c.stroke(); c.restore(); },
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
  hat: (c) => { oval(c, 0, -34, 66, 17, '#e2bf6f', 4); shape(c, 'M-38,-36C-40,-96 40,-96 38,-36C16,-26 -16,-26 -38,-36Z', '#f0d28a', 4); line(c, 'M-36,-46C-14,-36 14,-36 36,-46', P.pink, 12); line(c, 'M-22,-72L22,-72M-28,-60L28,-60', '#c99f4c', 3); },
};

const itemBox = { w: 210, h: 230, foot: 216 };
export function itemSprite(draw, scale, trim = false) {
  return paint(itemBox.w, itemBox.h, scale, trim, (x) => { x.translate(itemBox.w / 2, itemBox.foot); x.lineJoin = 'round'; x.lineCap = 'round'; draw(x); });
}
export { itemBox };

export function itemThumb(draw, px) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), c = canvasOf(px * dpr, px * dpr * 1.12), x = c.getContext('2d');
  const k = px * dpr / 176; x.translate(c.width / 2, c.height - 8 * k); x.scale(k, k); x.lineJoin = 'round'; x.lineCap = 'round';
  draw(x); return c;
}
