// What finished chapters leave behind. Same cut paper and ink as art.js, origin at the foot, about 200 units tall.
// The calf isn't here: it swims, so scene.js draws it from the ordinary manatee.
import { INK, shade, shape, line, dot, oval, tube } from './art.js';

const BONE = '#f3e6c4', CORAL = '#e0614a', ORANGE = '#f0893a', WOOD = '#8a6446', GREEN = '#6fa04a', SAND = '#d9bf94';

function oyster(c, x, y, r, k, col) { c.save(); c.translate(x, y); c.rotate(r); c.scale(k, k); shape(c, 'M-4,2C-22,-8 -24,-34 -8,-46C8,-52 24,-34 18,-14C15,-4 6,4 -4,2Z', col, 3); line(c, 'M-9,-8C-14,-20 -10,-32 -2,-38M2,-6C0,-18 4,-28 9,-32', shade(col, -0.35), 2.2); c.restore(); }
function blade(c, x, tip, h, col) { shape(c, `M${x - 5},0C${x - 8},${-h * 0.5} ${tip - 6},${-h * 0.7} ${tip},${-h}C${tip + 5},${-h * 0.66} ${x + 7},${-h * 0.4} ${x + 6},0Z`, col, 3); }
function branch(c, x, y, a, len, w, depth, col) {
  const u = x + Math.sin(a) * len, v = y - Math.cos(a) * len; tube(c, `M${x},${y}L${u},${v}`, col, w); dot(c, u, v, w * 0.36, shade(col, 0.45));
  if (depth) for (const [turn, k] of [[-0.55, 0.74], [0.12, 0.8], [0.66, 0.66]]) branch(c, x + (u - x) * (0.55 + depth * 0.12), y + (v - y) * (0.55 + depth * 0.12), a + turn, len * k, w * 0.74, depth - 1, col);
}
function hatchling(c, x, y, r) { c.save(); c.translate(x, y); c.rotate(r); for (const s of [-1, 1]) shape(c, `M6,${s * 7}C12,${s * 20} 4,${s * 26} -4,${s * 18}Z`, '#4d5a4a', 2.4); oval(c, 0, 0, 15, 11, '#6d7a5c', 2.6); line(c, 'M-8,0L9,0M-3,-8L-3,8M5,-7L5,7', '#48543c', 1.8); dot(c, 19, 0, 6.5, '#6d7a5c', 2.4); dot(c, 21, -2, 1.6, INK); c.restore(); }

export const LANDMARK_ART = {
  oysters: (c) => { shape(c, 'M-96,2C-92,-20 -60,-30 -30,-34C10,-40 66,-34 96,2Z', '#5b5f58'); [[-72, -2, -0.5, 0.95], [-44, -10, 0.2, 1.1], [-14, -12, -0.25, 1.25], [20, -12, 0.35, 1.15], [50, -6, -0.1, 1.05], [76, 0, 0.55, 0.85], [-58, 2, 0.4, 0.8], [-30, -44, -0.3, 0.95], [4, -50, 0.15, 1.05], [36, -40, 0.5, 0.9], [-2, 2, 0.1, 0.9], [34, 3, -0.4, 0.8]].forEach(([x, y, r, k], i) => oyster(c, x, y, r, k, ['#a7a79a', '#8f9790', '#c2bca6'][i % 3])); },
  seagrass: (c) => { [[-78, -96, 92], [-60, -52, 136], [-42, -58, 112], [-26, -12, 164], [-8, -20, 126], [8, 26, 150], [26, 20, 118], [42, 66, 142], [60, 56, 104], [76, 98, 116]].forEach(([x, tip, h], i) => blade(c, x, tip, h, i % 3 === 1 ? shade(GREEN, 0.18) : i % 3 ? GREEN : shade(GREEN, -0.22))); shape(c, 'M-94,3C-60,-10 60,-10 94,3Z', '#6b5f4a', 2.6); },
  coral: (c) => { shape(c, 'M-62,3C-56,-20 -26,-30 0,-28C30,-30 56,-18 62,3Z', '#6d6660'); branch(c, -22, -20, -0.42, 62, 17, 2, ORANGE); branch(c, 20, -20, 0.36, 66, 17, 2, shade(ORANGE, 0.12)); },
  turtles: (c, stage) => {
    shape(c, 'M-92,3C-70,-24 -30,-32 4,-30C44,-32 74,-18 92,3Z', SAND); line(c, 'M-40,-16C-26,-22 -8,-24 6,-22M20,-14C34,-18 48,-14 58,-8', shade(SAND, -0.3), 2.6);
    for (const x of [-70, 70]) { line(c, `M${x},2L${x},-62`, INK, 9); line(c, `M${x},2L${x},-62`, WOOD, 4); } line(c, 'M-70,-52C-36,-40 36,-40 70,-52', ORANGE, 4);
    line(c, 'M0,-24L0,-90', INK, 10); line(c, 'M0,-24L0,-90', WOOD, 5); shape(c, 'M-46,-146L46,-142L44,-84L-44,-88Z', '#f4efe0'); c.fillStyle = INK; c.textAlign = 'center'; c.font = '700 16px "Barlow Condensed", sans-serif'; c.fillText('TURTLE NEST', 0, -120); c.fillText('SHHH', 0, -98);
    if (stage >= 2) { line(c, 'M-34,-22L-24,-10L-14,-22L-4,-8', INK, 3.4); dot(c, -22, -20, 7, BONE, 2.6); dot(c, -6, -24, 6, BONE, 2.6); }
    if (stage >= 3) { hatchling(c, 30, -16, 0.2); hatchling(c, 60, 0, 0.5); hatchling(c, -44, -6, 2.9); }
  },
  marker: (c, stage) => {
    c.save(); c.scale(0.86, 0.86); if (stage < 2) c.rotate(0.05); tube(c, 'M0,2L0,-138', WOOD, 17); line(c, 'M-4,-8L-4,-130M5,-30L5,-96', shade(WOOD, -0.35), 2.4); for (const [x, y] of [[-7, -12], [6, -20], [-5, -28], [7, -7]]) dot(c, x, y, 4.4, BONE, 2);
    if (stage >= 2) { shape(c, 'M0,-176L46,-100L-46,-100Z', CORAL); c.fillStyle = '#fff6e0'; c.textAlign = 'center'; c.font = '700 44px "Barlow Condensed", sans-serif'; c.fillText('7', 0, -110); }
    if (stage >= 3) { shape(c, 'M-34,-92L-14,-92L-14,-78L-34,-78Z', '#3b444a', 3); dot(c, -24, -70, 9, '#ffe48a', 3); c.save(); c.translate(8, -172); shape(c, 'M-26,-2C-32,-22 -8,-32 8,-24C18,-18 14,0 -2,2Z', '#a58d72', 3); line(c, 'M6,-22C16,-30 10,-38 16,-44', INK, 10); line(c, 'M6,-22C16,-30 10,-38 16,-44', BONE, 5); dot(c, 17, -45, 6, BONE, 2.6); shape(c, 'M20,-49L52,-38C44,-26 28,-32 19,-40Z', ORANGE, 2.6); dot(c, 18, -46, 1.7, INK); c.restore(); }
    c.restore();
  },
};
export const CALF = { species: 'manatee', tone: 2, length: 0, heft: 100 };
export const CALF_SIZE = [0.36, 0.46, 0.56, 0.68];
