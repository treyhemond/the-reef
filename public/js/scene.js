// The shared tank: a paper-cut stretch of Florida underwater, 900 units tall. Desktops see
// all of it; phones pan. Touching it does things, but only on your own screen.
import { INK, boxOf, sprite, wave, PLANT_ART, DECOR_ART, drawTombstone, drawStone, drawEgg, itemSprite, itemBox } from './art.js';
import { VISITOR_ART, visitorSprite, visitorBox, PRIZE_ART, SHELL_ART, drawBottle } from './finds-art.js';
import { bodyOf, conditionOf, dietOf } from './shared/parts.js';
import { VISITORS } from './shared/finds.js';
import { CHAPTERS, STAGES } from './shared/story.js';
import { LANDMARK_ART, CALF, CALF_SIZE } from './landmarks.js';
import { lightAt, hourAt } from './light.js';
import { PLACES, placeOf, paletteFor, hash, mix, clear } from './places.js';

const H = 900, WIDE = 1600, TAU = Math.PI * 2, PANEL = 440; // PANEL: the side sheet on desktops
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const groundY = (z) => 742 + z * 66;
const lookSize = (size) => 0.27 + 0.66 * size;
// How long each response to being petted lasts, and how much each kind bends as it swims.
const ACTS = { roll: 1.3, dart: 0.5, spin: 1.1, glow: 1.6, hop: 0.8, hide: 1.5, puff: 2.2, snap: 0.45, ink: 0.6, flip: 1.1 };
const SWAY = { moray: 17, gar: 7, alligator: 10, manatee: 6, dolphin: 8, bonnethead: 12, greenturtle: 4, softshell: 4, burrfish: 5, shrimp: 4, stingray: 9 };
// Who keeps which hours. Everyone else sleeps at night, except the jelly, which has nothing to sleep with.
const NIGHT_OWLS = new Set(['octopus', 'moray', 'lobster', 'shrimp', 'alligator']);
const itemSize = (z) => 0.72 + z * 0.42;
const paper = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')]; };

export function createScene(canvas, { onTap = () => {}, onNoise = () => {} } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const swimmers = new Map(), items = new Map(), pellets = [], bubbles = [], dust = [];
  let W = WIDE, vw = 1, vh = 1, dpr = 1, dprCap = 2, k = 1, visTop = 0, cam = 0, camGoal = null, camRate = 5, slide = 0;
  let fine = 1, moving = 0; // `fine`: how sharp things are painted. `dpr`: how sharp the screen is right now, lower while the view slides
  let far, mid, near, front, veil = null, veilFor = '', reef = null, focusId = null, hoverId = null, cover = 0, reduced = false, raf = 0, last = 0, clock = 0, current = 0, slow = 0, strain = 0;
  let itemCache = new Map(), lightName = 'day', place = PLACES[0], L = paletteFor(place.id, 'day'), fade = null, forcedHour = null, ghost = null, dim = 0, waking = false, tagged = new Set(), tagTimer = 0;
  let slime = null, wipe = null, eggShake = 0, tied = 0;
  let Z = 1, ox = 0, oy = 0, unzoom = false; // pinch zoom, and how far into the zoomed picture we are looking
  let feedTo = null, lure = null, held = null; // where fingers are, and what they're up to
  const free = [], crumbs = [], sparks = [], rings = [], inks = [];
  const effects = [[sparks, null], [rings, null], [inks, 2.6], [crumbs, 0.42]];
  let calf = null; // the orphan, once there is one. Not a resident: it needs nothing and nothing eats it
  let giant = null, shells = [], bottles = [], treat = null; // a passing giant, what's in the sand, what's afloat, and the thing just dug up

  // ---- Painting the parts that never move -------------------------------
  // `q` is sharpness: hazy and out-of-focus layers don't need every pixel.
  const layer = (w, q = 1) => { const s = k * fine * q, [c, x] = paper(w * s, vh * fine * q); x.scale(s, s); x.translate(0, -visTop); c.wide = w; return [c, x]; };
  /** Most of each layer is clear water. Paint it small first, and note which stretches have something in them, top to bottom. */
  const COL = 40, SKETCH = 0.125;
  function spansOf(w, draw, pad = 16) {
    const n = Math.ceil(w / COL), cw = Math.ceil(w * SKETCH), ch = Math.ceil((H - visTop) * SKETCH), c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d', { willReadFrequently: true }); x.scale(SKETCH, SKETCH); x.translate(0, -visTop); draw(x);
    const { data } = x.getImageData(0, 0, cw, ch), p = Math.ceil(pad * SKETCH), out = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i * COL * SKETCH - p), b = Math.min(cw, (i + 1) * COL * SKETCH + p); let t = ch, u = -1;
      for (let py = 0; py < ch; py++) for (let px = a; px < b; px++) if (data[(py * cw + px) * 4 + 3]) { if (py < t) t = py; u = py; break; }
      if (u < 0) continue;
      const top = visTop + t / SKETCH - pad, foot = visTop + (u + 1) / SKETCH + pad, last = out.at(-1);
      if (last && last.to === i && Math.abs(last.top - top) + Math.abs(last.foot - foot) < 90) { last.to = i + 1; last.top = Math.min(last.top, top); last.foot = Math.max(last.foot, foot); } else out.push({ from: i, to: i + 1, top, foot });
    }
    return out;
  }
  function lay(c, shift) {
    const s = k * dpr, at = Math.round(shift * s), wide = c.wide * s;
    if (Z > 1 || !c.spans) { ctx.drawImage(c, -at, 0, wide, canvas.height); return; }
    const qx = c.width / wide, qy = c.height / canvas.height; // edges fall on whole pixels, so pieces meet without a seam
    for (const q of c.spans) {
      const x0 = Math.max(0, Math.round(q.from * COL * s) - at), x1 = Math.min(canvas.width, Math.round(Math.min(q.to * COL * s, wide)) - at), y0 = Math.max(0, Math.floor((q.top - visTop) * s)), y1 = Math.min(canvas.height, Math.ceil((q.foot - visTop) * s));
      if (x1 > x0 && y1 > y0) ctx.drawImage(c, (x0 + at) * qx, y0 * qy, (x1 - x0) * qx, (y1 - y0) * qy, x0, y0, x1 - x0, y1 - y0);
    }
  }
  function wavyBand(x, w, y, amp, seed, color) {
    x.beginPath(); x.moveTo(-10, H + 10); x.lineTo(-10, y);
    for (let i = 0; i <= w + 40; i += 20) x.lineTo(i, y + Math.sin(i / (95 + seed * 13) + seed * 2.1) * amp + Math.sin(i / 41 + seed) * amp * 0.25);
    x.lineTo(w + 20, H + 10); x.closePath();
    x.save(); x.shadowColor = 'rgba(2,10,13,.34)'; x.shadowBlur = 0; x.shadowOffsetY = -5 * k * fine; x.fillStyle = color; x.fill(); x.restore();
  }
  function speckle(x, w, y0, y1, n, color) { x.fillStyle = color; let q = n * 7 + 1; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const a = rnd(), b = rnd(), r = 0.6 + rnd() * 1.5; x.fillRect(a * w, lerp(y0, y1, b), r, r); } }
  const upright = (x, y0, y1, stops) => { const g = x.createLinearGradient(0, y0, 0, y1); for (const [at, c] of stops) g.addColorStop(at, c); return g; };
  const frontPad = 32; // room for the current and the soft edge at either end of a pan
  const brush = (x, w) => ({ x, w, top: visTop, L, R: W - WIDE });
  function paintFar() {
    const w = W; let x; [far, x] = layer(w, 0.6);
    x.fillStyle = upright(x, visTop, 800, [[0, L.water[0]], [0.4, L.water[1]], [1, L.water[2]]]); x.fillRect(0, visTop - 10, w, H + 400);
    const sun = x.createRadialGradient(w * 0.46, visTop - 90, 20, w * 0.46, visTop - 40, 640); sun.addColorStop(0, `rgba(${L.beam},${(L.beamA * 1.5).toFixed(3)})`); sun.addColorStop(1, `rgba(${L.beam},0)`); x.fillStyle = sun; x.fillRect(0, visTop, w, 700);
    for (let i = 0; i < 4; i++) wavyBand(x, w, [150, 280, 420, 560][i], 13, i, clear(L.water[2], 0.13));
    place.far(brush(x, w));
    x.fillStyle = upright(x, 420, 800, [[0, clear(L.haze, 0)], [1, clear(L.haze, 0.5)]]); x.fillRect(0, 420, w, 500); // distance
  }
  function paintMid() {
    let x; [mid, x] = layer(W, 0.8); place.mid(brush(x, W)); mid.spans = spansOf(W, (o) => place.mid(brush(o, W)));
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = upright(x, visTop, 780, [[0, `rgba(${L.beam},.16)`], [0.45, `rgba(${L.beam},0)`], [1, clear(L.haze, 0.34)]]); x.fillRect(0, visTop - 10, W, H + 20);
  }
  function paintNear() {
    let x; [near, x] = layer(W);
    const ground = (y, amp, seed, stops, o = x) => { o.beginPath(); o.moveTo(-10, H + 10); o.lineTo(-10, y); for (let i = 0; i <= W + 40; i += 20) o.lineTo(i, y + Math.sin(i / (95 + seed * 13) + seed * 2.1) * amp + Math.sin(i / 41 + seed) * amp * 0.25); o.lineTo(W + 20, H + 10); o.closePath(); o.fillStyle = upright(o, y - amp, H, stops); o.fill(); };
    ground(716, 9, 2, [[0, mix(L.sand[0], L.haze, 0.35)], [0.3, L.sand[0]], [1, L.sand[1]]]);
    place.near(brush(x, W)); // and then the sand drifts up around the bottom of it
    ground(762, 8, 4, [[0, mix(L.sand[0], '#ffffff', 0.08)], [0.25, L.sand[1]], [1, L.sand[2]]]);
    x.lineCap = 'round'; for (let i = 0; i < 60; i++) { const a = hash('rp' + i) * W, b = 774 + hash('rq' + i) * 58, l = 26 + hash('rl' + i) * 60; x.lineWidth = 2.4; x.strokeStyle = clear(i % 2 ? L.sand[2] : mix(L.sand[0], '#ffffff', 0.25), 0.3); x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + l / 2, b - 5, a + l, b + 1); x.stroke(); }
    for (let i = 0; i < 90; i++) { const a = hash('p' + i) * W, b = 770 + hash('q' + i) * 60, r = 2 + hash('r' + i) * 5; x.beginPath(); x.ellipse(a, b, r * 1.5, r, 0, 0, TAU); x.fillStyle = L.tone(['#c9a45c', '#b98d86', '#2a3538', '#cfc3a6'][i % 4]); x.globalAlpha = 0.45; x.fill(); }
    x.globalAlpha = 1;
    ground(838, 7, 3, [[0, L.sand[2]], [1, mix(L.sand[2], INK, 0.6)]]);
    speckle(x, W, 768, 900, 600, 'rgba(255,247,220,.1)');
    near.spans = spansOf(W, (o) => { ground(716, 9, 2, [[0, INK]], o); place.near(brush(o, W)); });
  }
  /** Shapes right up against the glass, too close to focus on: painted small, then smeared. */
  function paintFront() {
    const w = W + maxCam() * 0.35 + 2 * frontPad, q = 0.22 / Math.min(1, k * fine), [a, x] = layer(w, q);
    const paint = (o) => { o.save(); o.translate(frontPad, 0); place.front(brush(o, w - 2 * frontPad)); o.restore(); };
    paint(x);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = mix(L.water[2], INK, 0.6); x.fillRect(0, visTop - 50, w, H + 200);
    let y; [front, y] = layer(w, q); y.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 24; i++) { y.globalAlpha = 1 / (i + 1); const t = i / 24 * TAU * 2, r = i < 12 ? 1.6 : 3; y.globalCompositeOperation = 'source-over'; if (i) { y.globalCompositeOperation = 'destination-out'; y.fillRect(0, 0, front.width, front.height); y.globalCompositeOperation = 'lighter'; } y.drawImage(a, Math.cos(t) * r, Math.sin(t) * r); }
    front.spans = spansOf(w, paint, 24 + 4 / (k * fine * q)); // the smear spreads
  }
  // A shaft of light with soft edges, stretched to fit wherever it falls.
  const shaft = (() => { const [c, x] = paper(64, 128); let g = x.createLinearGradient(0, 0, 64, 0); for (const [at, a] of [[0, 0], [0.25, 0.55], [0.5, 1], [0.75, 0.55], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, 64, 128); x.globalCompositeOperation = 'destination-in'; g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.5, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 128); return c; })();
  let shaftFor = null, shaftLit = null;
  function drawShafts(strength, share = 1) {
    if (shaftFor !== L.beam) { shaftFor = L.beam; const [c, x] = paper(64, 128); x.drawImage(shaft, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = `rgb(${L.beam})`; x.fillRect(0, 0, 64, 128); shaftLit = c; }
    const n = place.slats ? 9 : 6, t = reduced ? 0 : clock; ctx.save(); ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < n * share; i++) {
      const wide = place.slats ? 70 + hash('sw' + i) * 50 : 120 + hash('sw' + i) * 190, a = (i + 0.2 + hash('sx' + i) * 0.6) / n * (W + 500) - cam * 0.45 + Math.sin(t * 0.13 + i * 1.7) * 34;
      ctx.globalAlpha = clamp(L.beamA * strength * (0.75 + 0.35 * Math.sin(t * 0.35 + i * 2.3)), 0, 1);
      ctx.save(); ctx.translate(a, visTop - 6); ctx.transform(1, 0, -0.5, 1, 0, 0); ctx.drawImage(shaftLit, -wide / 2, 0, wide, 800 - visTop); ctx.restore();
    }
    ctx.restore();
  }
  // The net of light a moving surface throws on the sand. Two copies sliding past each other.
  const net = (() => {
    const n = 192, [c, x] = paper(n, n), px = x.createImageData(n, n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = i / n * TAU - 250, b = j / n * TAU - 250; let u = a, v = b, q = 1;
      for (let m = 0; m < 5; m++) { const t = 3.1 * (1 - 3.5 / (m + 1)), u2 = a + Math.cos(t - u) + Math.sin(t + v), v2 = b + Math.sin(t - v) + Math.cos(t + u); u = u2; v = v2; q += 1 / Math.hypot(a / (Math.sin(u + t) / 0.005), b / (Math.cos(v + t) / 0.005)); }
      const l = Math.min(1, Math.abs(1.17 - (q / 5) ** 1.4) ** 8), o = (j * n + i) * 4; px.data[o] = px.data[o + 1] = px.data[o + 2] = 255; px.data[o + 3] = l * 255;
    }
    x.putImageData(px, 0, 0); return c;
  })();
  let netFor = null, netFill = null;
  function drawNet() {
    if (L.beamA < 0.08) return;
    if (netFor !== L.beam) { netFor = L.beam; const [c, x] = paper(192, 192); x.drawImage(net, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = `rgb(${L.beam})`; x.fillRect(0, 0, 192, 192); netFill = ctx.createPattern(c, 'repeat'); }
    const t = reduced ? 0 : clock; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = netFill;
    for (const [dx, dy, s, a] of [[9, 3, 1.5, 0.62], [-7, 4, 2.1, 0.42]]) { ctx.save(); ctx.globalAlpha = clamp(L.beamA * a * 1.6, 0, 0.6); ctx.beginPath(); ctx.rect(cam - 10, 722, vw / k + 20, 126); ctx.clip(); ctx.translate(t * dx, 722 + t * dy % 192); ctx.scale(s, s * 0.34); const x0 = (cam - t * dx - 10) / s; ctx.fillRect(x0, -600, (vw / k + 20) / s, 1400); ctx.restore(); }
    ctx.restore();
  }
  // Where each far-off fish, blade of grass and speck of plankton belongs. Thrown once: hashing them every frame adds up.
  const dice = (n, ...keys) => Array.from({ length: n }, (_, i) => keys.map((key) => hash(key + i)));
  const fry = dice(Math.max(...PLACES.map((p) => p.school[1])), 'fx', 'fy', 'fr'), clumps = dice(8, 'gc', 'gy'), leaves = dice(64, 'gx', 'gh', 'gw', 'gl'), motes = dice(26, 'mx', 'my', 'mr');
  /** Small fish a long way off, minding their own business. Scenery, not residents. */
  // They keep their places in the school, even while they're getting out of the way.
  const dart = fry.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
  let splash = null;
  function scatter(dt) {
    if (!giant && !splash && !darting) return;
    const big = giant && whereabouts(), t = clock, span = W + 900, q = t % (span / 26) * 26 - 450;
    const cx = Math.floor(t / (span / 26)) % 2 ? W - q : q, cy = 330 + Math.sin(t * 0.11) * 90;
    darting = false;
    for (let i = 0; i < place.school[1]; i++) {
      const d = dart[i], [a, b] = fry[i], x = cx + (a - 0.5) * 250 + Math.sin(t * 0.7 + i) * 12, y = cy + (b - 0.5) * 110 + Math.sin(t * 0.9 + i * 1.9) * 9;
      // The visitor and the tap are in the residents' layer. The school moves only 45% as far.
      if (splash) flee(d, x - splash[0] + cam * 0.55, y - splash[1], 240, 820);
      if (big) flee(d, x - big[0] + cam * 0.55, y - big[1], giant.long * 0.48 + 90, 2100 * dt);
      d.vx += (-16 * d.x - 7 * d.vx) * dt; d.vy += (-16 * d.y - 7 * d.vy) * dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (Math.abs(d.x) + Math.abs(d.y) + Math.abs(d.vx) + Math.abs(d.vy) > 0.01) darting = true;
    }
    splash = null;
  }
  let darting = false;
  function flee(d, dx, dy, radius, push) {
    const r = Math.sqrt(dx * dx + dy * dy); if (r >= radius) return;
    const kick = push * (1 - r / radius) / Math.max(22, r);
    d.vx = clamp(d.vx + kick * dx, -800, 800); d.vy = clamp(d.vy + kick * dy, -800, 800);
  }
  function drawMotes() {
    const m = place.motes, t = reduced ? 0 : clock;
    for (let i = 0; i < m.count; i++) {
      const [a, b, c] = motes[i], x = a * W + current * 22 + Math.sin(t * 0.13 + i) * 40;
      if (!onScreen(x, 20)) continue;
      const phase = (b + t * m.sink * (0.7 + c) / 560) % 1, y = visTop + 120 + phase * 560 + Math.sin(t * 0.21 + i * 2) * 26;
      const pulse = Math.sin(t * 0.8 + i * 1.7);
      if (m.kind === 'plankton') { shine(x, y, 9 + c * 10, L.glow * (0.2 + 0.16 * pulse), cool); continue; }
      ctx.globalAlpha = (0.34 + pulse * 0.15) * Math.min(1, phase * 10, (1 - phase) * 10);
      if (m.leafEvery && i % m.leafEvery === 0) {
        const r = 5 + c * 4;
        ctx.save(); ctx.translate(x, y); ctx.rotate(i + Math.sin(t * 0.6 + i) * 0.65); ctx.drawImage(leaf, -r, -r / 2, r * 2, r); ctx.restore();
      } else if (m.kind === 'sparkle') ctx.drawImage(glint, x - 5, y - 5, 10, 10);
      else { ctx.fillStyle = m.color; ctx.fillRect(x, y, 2 + c * 2, 1 + c * 2); }
    }
    ctx.globalAlpha = 1;
  }
  function drawSchool() {
    const [color, n] = place.school, t = reduced ? 20 : clock, span = W + 900, way = Math.floor(t / (span / 26)) % 2 ? -1 : 1, q = (t % (span / 26)) * 26 - 450, cx = way > 0 ? q : W - q, cy = 330 + Math.sin(t * 0.11) * 90;
    ctx.fillStyle = mix(L.tone(color), L.haze, 0.15); ctx.beginPath();
    for (let i = 0; i < n; i++) { const [a, b, c] = fry[i], x = dart[i].x + cx + (a - 0.5) * 250 + Math.sin(t * 0.7 + i) * 12, y = dart[i].y + cy + (b - 0.5) * 110 + Math.sin(t * 0.9 + i * 1.9) * 9, r = 8 + c * 6, w = way * r, flick = Math.sin(t * 8 + i * 2.4) * r * 0.25; ctx.moveTo(x + w * 1.5, y); ctx.quadraticCurveTo(x, y - r * 0.75, x - w * 1.1, y); ctx.lineTo(x - w * 1.9, y + flick - r * 0.6); ctx.lineTo(x - w * 1.9, y + flick + r * 0.6); ctx.lineTo(x - w * 1.1, y); ctx.quadraticCurveTo(x, y + r * 0.75, x + w * 1.5, y); }
    ctx.fill();
  }
  /** Whatever grows here, leaning with the water. */
  function drawGrass() {
    const [dark, light, tall] = place.grass, t = reduced ? 0 : clock * (1 + gale() * 2);
    for (const [color, odd] of [[dark, 0], [light, 1]]) {
      ctx.fillStyle = L.tone(color); ctx.beginPath();
      for (let i = odd; i < 64; i += 2) { const [cx, cy] = clumps[i >> 3], [a, b, c, q] = leaves[i], x = 330 + cx * (W - 640) + (a - 0.5) * 110; if (!onScreen(x, 60)) continue; const h = tall * (0.55 + b * 0.8), y = 748 + cy * 18, w = 4.4 + c * 3, lean = current * h * 0.14 + (q - 0.5) * 22 + Math.sin(t * 0.9 + x / 80 + i) * (9 + gale() * 26) * h / 90; ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w * 0.6 + lean * 0.25, y - h * 0.55, x + lean, y - h); ctx.quadraticCurveTo(x + w + lean * 0.25, y - h * 0.5, x + w, y); }
      ctx.fill();
    }
  }
  /** The water's own light on whatever is in it: bright on the back, dim underneath. */
  function steep(img, haze = 0) { const x = img.getContext('2d'); const [w, h] = img.full ?? [img.width, img.height], [l, t] = img.at ?? [0, 0]; x.setTransform(1, 0, 0, 1, -l, -t); x.globalAlpha = 1; x.globalCompositeOperation = 'source-atop'; const all = { night: 0.2, storm: 0.14, dusk: 0.06 }[L.light] ?? 0; if (all) { x.fillStyle = clear(L.water[1], all); x.fillRect(0, 0, w, h); } x.fillStyle = upright(x, 0, h, [[0.05, `rgba(${L.beam},.2)`], [0.45, `rgba(${L.beam},0)`], [0.55, clear(L.deep, 0)], [1, clear(L.deep, 0.42)]]); x.fillRect(0, 0, w, h);
    if (haze) { x.fillStyle = clear(L.haze, haze); x.fillRect(0, 0, w, h); }
    return img;
  }
  // Soft light, made once and stretched as needed: plankton, jellies, and whatever is in the egg.
  const lamp = (r, g, b) => { const [c, x] = paper(128, 128), f = x.createRadialGradient(64, 64, 2, 64, 64, 64); f.addColorStop(0, `rgba(${r},${g},${b},.95)`); f.addColorStop(0.35, `rgba(${r},${g},${b},.32)`); f.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = f; x.fillRect(0, 0, 128, 128); return c; };
  const [leaf, blade] = paper(32, 16), [glint, star] = paper(20, 20);
  blade.fillStyle = '#dfb45d'; blade.fill(new Path2D('M0 8 Q13 -6 32 8 Q16 23 0 8'));
  blade.fillStyle = '#927331'; blade.fill(new Path2D('M0 8 L32 8 Q16 23 0 8'));
  star.fillStyle = '#efffff'; star.fill(new Path2D('M10 0 L12 8 L20 10 L12 12 L10 20 L8 12 L0 10 L8 8 Z'));
  const [bubble, rim] = paper(40, 40);
  rim.strokeStyle = 'rgba(227,255,246,.55)'; rim.lineWidth = 3; rim.beginPath(); rim.arc(20, 20, 17, 0, TAU); rim.stroke();
  rim.fillStyle = '#fff9df'; rim.beginPath(); rim.ellipse(13, 11, 4, 2.4, -0.65, 0, TAU); rim.fill();
  const warm = lamp(255, 214, 130), cool = lamp(110, 240, 225);
  const shine = (x, y, r, a, img = warm) => { if (a <= 0.01) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(img, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; };

  // ---- Layout -----------------------------------------------------------
  // On a phone the tank starts small and is extended as it fills, so it never looks abandoned.
  function fitWorld() {
    const n = reef ? reef.creatures.filter((c) => c.status === 'alive').length : 8;
    const next = vw / vh < 0.85 ? clamp(Math.round((1000 + (n - 6) * 28) / 100) * 100, 1000, WIDE) : WIDE;
    if (next === W) return false;
    const q = next / W; W = next; cam *= q; camGoal = null;
    for (const s of swimmers.values()) { s.x *= q; s.tx *= q; }
    return true;
  }
  const fitCanvas = () => { canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); };
  /** Nobody can read fine detail while it slides past, so a phone draws fewer pixels until the view comes to rest. */
  function sharpness() { const next = moving > 0 ? Math.min(fine, Math.max(1, fine * 0.72)) : fine; if (next !== dpr) { dpr = next; fitCanvas(); } }
  function resize(keepSprites = false) {
    if (canvas.clientWidth !== vw || canvas.clientHeight !== vh) fade = null;
    vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight; fitWorld();
    fine = dpr = Math.min(dprCap, devicePixelRatio || 1);
    k = Math.max(vh / H, vw / W);
    visTop = H - vh / k;
    fitCanvas();
    if (!keepSprites) for (const s of swimmers.values()) s.img = null;
    if (giant) giant.img = null; if (calf) calf.img = null;
    repaint(); cam = clamp(cam, 0, maxCam()); steady(); redraw();
  }
  function repaint() {
    itemCache = new Map(); slime = null; wipe = null; paintFar(); paintMid(); paintNear(); paintFront();
    veil = null;
  }
  /** Dark corners and murky water, mixed once into a single small sheet and stretched over everything. */
  function drawVeil() {
    const murk = (reef?.murk ?? 0) / 80, key = murk.toFixed(3);
    if (!veil || veilFor !== key) {
      const [c, x] = paper(vw / 2, vh / 2), r = Math.hypot(vw, vh) / 2, dark = mix(L.water[2], INK, 0.7); x.scale(c.width / vw, c.height / vh);
      const g = x.createRadialGradient(vw / 2, vh * 0.42, r * 0.45, vw / 2, vh * 0.42, r * 1.12); g.addColorStop(0, clear(dark, 0)); g.addColorStop(1, clear(dark, 0.72)); x.fillStyle = g; x.fillRect(0, 0, vw, vh);
      if (murk > 0.05) { x.fillStyle = `rgba(44,46,16,${(murk * 0.46).toFixed(3)})`; x.fillRect(0, 0, vw, vh); }
      veil = c; veilFor = key;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(veil, 0, 0, canvas.width, canvas.height);
  }
  function rememberView() {
    if (reduced || !reef || !far || canvas.clientWidth !== vw || canvas.clientHeight !== vh) return;
    const [c, x] = paper(canvas.width, canvas.height); x.drawImage(canvas, 0, 0); fade = { img: c, t: 0 };
  }
  function relight(first = false) {
    const next = reef?.event?.kind === 'storm' ? 'storm' : lightAt(forcedHour ?? hourAt((reef?.now ?? Date.now()) + (reef ? clockSince() : 0)));
    if (next === lightName) return false;
    if (!first) rememberView();
    lightName = next; L = paletteFor(place.id, next); return true;
  }
  const maxCam = () => Math.max(0, W - vw / k);
  const toWorld = (px, py) => [(px + ox) / Z / k + cam, (py + oy) / Z / k + visTop];
  const steady = () => { ox = clamp(ox, 0, vw * (Z - 1)); oy = clamp(oy, 0, vh * (Z - 1)); };
  const lens = (s = 1) => ctx.setTransform(Z * s, 0, 0, Z * s, -ox * dpr, -oy * dpr); // everything in the water goes through this
  /** Zoom, keeping whatever is under (px, py) under it. */
  function zoomAt(next, px, py) { const q = clamp(next, 1, 2.8); ox = (px + ox) / Z * q - px; oy = (py + oy) / Z * q - py; Z = q; steady(); }
  function pan(dx, dy) { const to = ox - dx, fit = clamp(to, 0, vw * (Z - 1)); ox = fit; cam = clamp(cam + (to - fit) / Z / k, 0, maxCam()); oy = clamp(oy - dy, 0, vh * (Z - 1)); }
  const lowest = () => (cover ? Math.max(visTop + 200, visTop + (vh - cover) / k - 90) : 640); // how deep to swim and still be seen
  const paneW = () => (vw >= 820 && focusId ? Math.max(200, vw - PANEL) : vw);

  // ---- Residents --------------------------------------------------------
  function setReef(next) {
    const first = !reef, was = reef;
    reef = next; reefAt = performance.now();
    if ([fitWorld(), relight(first)].some(Boolean)) resize(); // both must run
    const ids = new Set();
    for (const c of next.creatures) {
      if (c.status !== 'alive') continue;
      ids.add(c.id);
      const move = bodyOf(c.genes).move, z = hash(c.id + 'z');
      let s = swimmers.get(c.id);
      if (!s) {
        s = { id: c.id, move, z, x: 90 + hash(c.id) * (W - 180), y: move === 'crawl' ? groundY(z) - 30 : visTop + 190 + hash(c.id + 'y') * (lowest() - visTop - 190), vx: 0, vy: 0, face: hash(c.id + 'f') > 0.5 ? 1 : -1, turn: 0, phase: hash(c.id + 'p') * TAU, rest: 0, wait: 0, wiggle: 0, gulp: 0, blinkAt: 2 + hash(c.id + 'b') * 4, phase0: hash(c.id + 'p') };
        s.trailAt = clock + 1 + s.phase0 * 9; s.turn = s.face; swimmers.set(c.id, s); aim(s, c);
      }
      if (s.key !== spriteKey(c)) s.img = null;
      const eloping = c.seeing && !s.c?.seeing, arrived = !s.c;
      s.c = c; if (eloping) { aim(s, c); s.wait = 0; if (reduced || first || arrived) { s.x = s.tx; s.y = s.ty; } }
      const bulk = bodyOf(c.genes).bulk;
      s.mood = conditionOf(c).mood; s.look = lookSize(c.size) * bulk;
      s.period = 1.6 + (bulk - 0.7) * 6;
    }
    for (const id of swimmers.keys()) if (!ids.has(id)) swimmers.delete(id);
    free.length = 0;
    for (const s of swimmers.values()) if (s.move !== 'crawl') free.push(s);
    free.sort((a, b) => a.z - b.z);
    const before = new Set(items.keys()); items.clear();
    const put = (it) => { items.set(it.id, it); if (!first && !reduced && was?.me && !before.has(it.id)) { it.born = clock; for (let i = 0; i < 9; i++) dust.push({ x: it.x * W + (i - 4) * 13, y: groundY(it.z) + 6, vx: (i - 4) * 26, vy: -30 - hash(it.id + i) * 60, r: 5 + hash(i + it.id) * 7, t: 0 }); } };
    for (const p of next.plants) put({ ...p, art: PLANT_ART[p.kind], sway: true });
    for (const d of next.decor) put({ ...d, art: DECOR_ART[d.kind] ?? PRIZE_ART[d.kind] ?? drawStone });
    for (const { id, at } of CHAPTERS) { // what the chapters have built so far. A spot used twice is the same thing, further along
      const stage = next.story?.landmarks[id] ?? 0, spots = new Map();
      for (let i = 0; i < stage; i++) for (const [x, z] of at[i]) spots.set(x, { id: `lm${id}${i}-${x}`, landmark: id, kind: `lm${id}${i}`, x, z, big: 1.35, sway: id === 'seagrass', art: (c) => LANDMARK_ART[id](c, i + 1), lit: id === 'marker' && i + 1 >= STAGES });
      for (const it of spots.values()) put(it);
    }
    const raised = next.story?.landmarks.calf; if (raised == null) calf = null; else if (calf?.stage !== raised) calf = { stage: raised, img: null, from: calf?.from ?? clock - 20 };
    const e = next.event, old = was?.event;
    if (e?.kind === 'egg') { const done = e.done / e.need; put({ id: 'egg', egg: true, kind: `egg${e.done}`, x: e.x, z: 0.62, done, art: (c) => drawEgg(c, done) }); if (old?.id === e.id && e.done > old.done) { eggShake = 1.4; puff(e.x * W, groundY(0.62) - 60, 10); } }
    for (const g of next.graves.slice(0, 5)) if (next.now - g.diedAt < 6 * 864e5) put({ id: 'rip' + g.id, grave: g, kind: 'rip', x: 0.1 + hash(g.id + 'rip') * 0.8, z: 0.04, art: drawTombstone });
    // Storm: one more thing roped down for each turn somebody took
    tied = e?.kind === 'storm' ? e.done / e.need : 0;
    const loose = [...items.values()].filter((i) => !i.egg && !i.grave && !i.landmark).sort((a, b) => hash(a.id + 'tie') - hash(b.id + 'tie')), had = old?.kind === 'storm' ? Math.ceil(loose.length * old.done / old.need) : 0;
    loose.slice(0, Math.ceil(loose.length * Math.min(1, tied))).forEach((it, i) => { it.rope = i >= had && !reduced ? clock : -9; });
    if (old?.kind === 'bloom' && (e?.id !== old.id || e.done > old.done)) { if (!reduced) wipe = { from: slime ?? paintSlime(old.done / old.need), t: 0 }; slime = null; }
    // What's here that isn't a resident
    shells = (next.me?.shells ?? []).map((q) => ({ ...q, wink: hash(q.id) * 5 }));
    bottles = (next.bottles ?? []).map((b) => ({ ...b, sway: hash(b.id) * TAU }));
    const v = next.visitor;
    if (!v) giant = null; else if (giant?.id !== v.id) { const kind = VISITORS.find((o) => o.id === v.kind); giant = { id: v.id, kind: v.kind, long: kind.long, y: 300 + hash(v.id) * 90, from: clock - (first ? 9 : 0), img: null }; }
    if (first) cam = maxCam() / 2;
    redraw();
  }
  let sharp = 1; // redraw residents crisper once a zoom settles
  const sharpen = () => { if (Math.abs(sharp - Z) < 0.25) return; sharp = Z; for (const s of swimmers.values()) s.img = null; };
  const spriteKey = (c) => `${JSON.stringify(c.genes)}${c.size.toFixed(2)}${c.hat}`;
  function pictures(s) {
    if (!s.img) {
      const scale = Math.min(3, k * fine * s.look * 1.1 * Math.min(2, sharp));
      const haze = s.move === 'crawl' || s.id === focusId ? 0 : 0.18 * (1 - s.z) ** 2;
      s.img = steep(sprite(s.c.genes, scale, { hat: s.c.hat, trim: true }), haze); s.shut = steep(sprite(s.c.genes, scale, { hat: s.c.hat, blink: true, trim: true }), haze); s.key = spriteKey(s.c);
    }
    if (s.asleep) return s.shut;
    return clock % 7 > s.blinkAt && clock % 7 < s.blinkAt + 0.13 ? s.shut : s.img;
  }
  /** Off duty: at night, or by day for the ones who work nights. Hungry, rattled or just-poked animals stay up. */
  const sleepy = (s, c) => reef?.me && s.id !== focusId && c.genes.species !== 'jelly' && !c.seeing && clock > (s.upUntil ?? 0) && c.stress < 50 && c.hunger < 60 && gale() < 0.2
    && (lightName === 'night') !== NIGHT_OWLS.has(c.genes.species) && hash(`${s.id}nap${Math.floor((clock + s.phase0 * 40) / 80)}`) < 0.55;
  const wakeUp = (s, secs = 45) => { s.upUntil = clock + secs; s.asleep = false; };
  /** A hungry hunter picks somebody to follow. All show: who really gets eaten is decided elsewhere. */
  function stalk(s, c) {
    if (dietOf(c.genes) !== 'hunter' || s.move !== 'swim' || c.hunger < 35 || Math.random() > 0.1 + c.hunger / 200) return false;
    const menu = [...swimmers.values()].filter((o) => o !== s && o.move !== 'crawl' && o.c.size < c.size * 0.85 && o.id !== c.friend && !o.c.seeing && o.id !== focusId && Math.abs(o.x - s.x) < 700);
    if (!menu.length) return false;
    s.prey = { id: (menu.find((o) => o.id === c.grudge?.id) ?? menu[Math.floor(Math.random() * menu.length)]).id, until: clock + 5 + Math.random() * 5 }; s.rest = 0; return true;
  }
  function aim(s, c) {
    const mood = conditionOf(c).mood, r = Math.random;
    if (c.seeing) { // behind the big rock, more or less
      const left = hash([c.id, c.seeing].sort().join()) < 0.5, side = c.id < c.seeing ? -1 : 1;
      s.tx = (left ? 330 : W - 310) + side * 62 + (r() - 0.5) * 26; s.ty = s.move === 'crawl' ? groundY(s.z) - 30 : 610 + (r() - 0.5) * 40; s.rest = 3 + r() * 4; return;
    }
    s.pal = null; s.prey = null; s.asleep = false;
    if (sleepy(s, c)) { s.dozing = true; s.rest = 14 + r() * 16; s.tx = clamp(s.x + (r() - 0.5) * 240, 90, W - 90); s.ty = s.move === 'crawl' ? groundY(s.z) - 30 : Math.min(lowest(), 640) - hash(s.id + 'bed') * 70; return; }
    s.dozing = false;
    if (stalk(s, c)) return;
    const pal = c.friend && swimmers.get(c.friend); // friends drift back to each other
    if (pal && !pal.dozing && s.move === 'swim' && pal.move === 'swim' && s.id > pal.id && r() < 0.7) { s.pal = { id: pal.id, until: clock + 10 + r() * 14, side: r() < 0.5 ? -1 : 1 }; s.rest = 0; return; } // and one of them always leads
    if (pal && (s.move !== 'swim' || pal.move !== 'swim') && r() < 0.6) { s.tx = clamp(pal.x + (r() < 0.5 ? -1 : 1) * (90 + r() * 40), 70, W - 70); s.ty = s.move === 'crawl' ? groundY(s.z) - 30 : clamp(pal.y + (r() - 0.5) * 70, visTop + 150, lowest()); s.rest = 1 + r() * 3; return; }
    s.tx = clamp(s.x + (r() - 0.5) * 900, 90, W - 90);
    if (s.move === 'crawl') { s.tx = clamp(s.x + (r() - 0.5) * 420, 70, W - 70); s.ty = groundY(s.z) - 30; s.rest = 1 + r() * 5; return; }
    const deep = lowest();
    s.ty = mood === 'dire' ? deep - r() * 40 : mood === 'hungry' && r() < 0.6 ? visTop + 150 + r() * 90 : lerp(visTop + 130, deep, r());
    s.rest = r() < 0.35 ? r() * 2.5 : 0;
    if (c.stress >= 50) s.rest = 0;
  }
  function bite(p) {
    if (reduced) return;
    if (crumbs.length <= 27) for (let i = -1; i <= 1; i++) crumbs.push({ x: p.x, y: p.y, vx: i * 64, vy: i ? 32 : -56, c: p.c, t: 0 });
    if (bubbles.length < 26) bubbles.push({ x: p.x, y: p.y, r: 3, v: 95 });
  }
  function step(s, dt) {
    const c = s.c;
    s.wiggle = Math.max(0, s.wiggle - dt); s.gulp = Math.max(0, s.gulp - dt); s.shy = Math.max(0, (s.shy ?? 0) - dt);
    if (s.act && (s.act.t += dt) > ACTS[s.act.kind]) s.act = null;
    if (s.id === focusId) { // held up for inspection, clear of the plaque
      s.vx *= 0.9; s.vy = 0; s.phase += dt * 3; const [x, y] = podium(s), ease = Math.min(1, dt * 4);
      s.x = lerp(s.x + s.vx * dt, x, ease); s.y = lerp(s.y, y, ease); return;
    }
    if (held?.id === s.id) { // in your hand, more or less
      const [x, y] = held.at, q = Math.min(1, dt * 5), px = s.x; s.x = lerp(s.x, x, q); if (s.move !== 'crawl') s.y = lerp(s.y, y, q);
      if (Math.abs(x - px) > 6) s.face = Math.sign(x - px); s.turn = lerp(s.turn, s.face, Math.min(1, dt * 6)); s.phase += dt * 6; s.vx = s.vy = 0; return;
    }
    const called = lure && !s.shy && c.stress < 50 && !c.seeing && Math.hypot(lure[0] - s.x, (lure[1] - s.y) * (s.move === 'crawl' ? 0.3 : 1)) < 520;
    if (called) { const a = hash(s.id + 'q') * TAU, r = 60 + hash(s.id + 'r') * 70; s.tx = clamp(lure[0] + Math.cos(a) * r, 40, W - 40); s.ty = s.move === 'crawl' ? groundY(s.z) - 30 : clamp(lure[1] + Math.sin(a) * r * 0.7, visTop + 70, 740); s.wait = 0; }
    const snack = pellets.length && s.eats && pellets.reduce((b, p) => (!b || Math.abs(p.x - s.x) + Math.abs(p.y - s.y) < Math.abs(b.x - s.x) + Math.abs(b.y - s.y) ? p : b), null);
    if (snack && s.move !== 'crawl') { s.tx = snack.x; s.ty = snack.y; s.wait = 0; if (Math.hypot(snack.x - s.x, snack.y - s.y) < 46) { pellets.splice(pellets.indexOf(snack), 1); bite(snack); onNoise('eat', c); s.wiggle = 0.6; s.gulp = 0.35; } }
    if (snack || called) { wakeUp(s); s.prey = s.pal = null; }
    if (s.asleep && (s.shy || clock < (s.upUntil ?? 0))) { s.asleep = s.dozing = false; s.wait = 0; }
    const foe = c.grudge && !s.shy && !s.asleep && !snack && !called && !c.seeing && swimmers.get(c.grudge.id);
    if (foe && s.move !== 'crawl' && clock > (s.huffAt ?? 0) && Math.hypot(foe.x - s.x, foe.y - s.y) < 170) { s.huffAt = clock + 9; s.huff = 1.8; s.face = Math.sign(foe.x - s.x) || 1; s.tx = clamp(s.x - s.face * 380, 70, W - 70); s.ty = clamp(s.y + (Math.random() - 0.5) * 260, visTop + 130, lowest()); s.wait = 0; s.prey = s.pal = null; } // can't stand the sight of it
    s.huff = Math.max(0, (s.huff ?? 0) - dt);
    const pal = s.pal && swimmers.get(s.pal.id), prey = s.prey && swimmers.get(s.prey.id);
    if (pal && clock < s.pal.until) { s.tx = clamp(pal.x - (pal.face || 1) * 70, 70, W - 70); s.ty = clamp(pal.y + s.pal.side * 74, visTop + 120, lowest()); s.wait = 0; } else if (s.pal) { s.pal = null; aim(s, c); }
    if (prey && clock < s.prey.until) { const from = Math.sign(s.x - prey.x) || 1; s.tx = clamp(prey.x + from * 150, 60, W - 60); s.ty = clamp(prey.y + 24, visTop + 120, lowest()); s.wait = 0; }
    else if (s.prey) { if (prey && Math.hypot(prey.x - s.x, prey.y - s.y) < 240) { s.wiggle = 0.9; s.tx = prey.x; s.ty = prey.y; wakeUp(prey, 20); prey.shy = 0.9; prey.wait = 0; prey.tx = clamp(prey.x + (Math.sign(prey.x - s.x) || 1) * 420, 60, W - 60); prey.ty = clamp(prey.y - 120, visTop + 120, lowest()); s.prey = null; } else aim(s, c); }
    if (s.wait > 0) { s.wait -= dt; s.vx *= 0.94; s.vy *= 0.94; } else {
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy);
      if (d < 24 && !called && !s.pal && !s.prey) { if (s.dozing && !s.asleep) { s.asleep = true; s.wait = s.rest; } else { s.wait = s.asleep ? 0 : s.rest; aim(s, c); } }
      let speed = s.move === 'crawl' ? 16 : s.move === 'float' ? 24 : 46;
      if (s.mood === 'dire') speed *= 0.4; else if (c.elder) speed *= 0.6; else if (c.stress >= 50) speed *= 2.2;
      if (c.seeing && d > 120) speed = s.move === 'crawl' ? 130 : 260; // eager
      if (called) speed = Math.min(s.move === 'crawl' ? 70 : 190, 20 + d * 1.6); if (s.shy) speed *= 3.4;
      if (pal) speed = Math.min(150, 26 + d * 0.9); if (prey) speed = Math.min(84, 20 + d * 0.6); if (s.dozing) speed *= 0.6;
      if (snack) speed = 210; if (s.wiggle > 0.6) speed *= 3;
      s.vx = lerp(s.vx, dx / (d || 1) * speed, dt * 2); s.vy = lerp(s.vy, dy / (d || 1) * speed * (s.move === 'swim' ? 0.7 : 1), dt * 2);
    }
    // A few beats, then coast. Both cosines average out over a whole stride.
    let pace = 1, drift = 0;
    if (s.move === 'swim' && !s.asleep && !s.dozing && !s.eats && !called && !s.shy && !pal && !prey && !c.seeing && !s.huff && !s.wiggle && s.mood !== 'dire') {
      if (s.wait <= 0) {
        const beat = TAU * (clock / s.period + s.phase0);
        pace += 0.62 * Math.cos(beat) + 0.16 * Math.cos(2 * beat);
      }
      drift = current * 12 * clamp(Math.min(s.x, W - s.x) / 90, 0, 1);
    }
    s.x += (s.vx * pace + drift) * dt; s.y += s.vy * pace * dt;
    if (s.move === 'crawl') s.y = lerp(s.y, groundY(s.z) - 30, dt * 1.6); else if (lure || s.shy) s.y = clamp(s.y, visTop + 40, 790);
    s.x = clamp(s.x, -40, W + 40);
    if (Math.abs(s.vx) > 3) s.face = Math.sign(s.vx);
    s.turn = lerp(s.turn, s.face, Math.min(1, dt * 5));
    s.phase += dt * pace * (s.asleep ? 0.8 : 2.2 + Math.hypot(s.vx, s.vy) * 0.055 + (s.wiggle > 0 ? 10 : 0));
  }
  const podium = (s) => [clamp(s.x, cam + (vw < 820 ? 90 : 140) / k, cam + (paneW() - (vw < 820 ? 90 : 140)) / k), cover ? visTop + (vh - cover) * 0.54 / k : s.move === 'crawl' ? s.y : clamp(s.y, visTop + 160, 600)];
  const onScreen = (x, w) => x > cam - w && x < cam + vw / k + w;
  function drawSwimmer(s) {
    const size = s.look * 1.1, box = boxOf(s.c.genes), w = box.w * size, h = box.h * size;
    if (!onScreen(s.x, w / 2)) return;
    const img = pictures(s), alive = reduced ? 0 : 1, smooth = dprCap > 1, ground = groundY(s.z) + 6;
    // A flat shadow on the sand, fainter the higher it swims
    const near01 = clamp(1 - (ground - s.y) / 330, 0, 1); if (near01 > 0.05) { ctx.globalAlpha = 0.26 * near01; ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(s.x, ground, 44 * size * (0.6 + near01 * 0.4), 7 * size, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    if (s.id === focusId) shine(s.x, s.y, 170 * size, 0.42, cool);
    const act = s.act && alive ? s.act : null, at = act ? act.t / ACTS[act.kind] : 0, arc = Math.sin(at * Math.PI);
    if (s.c.genes.species === 'jelly') shine(s.x, s.y - 8 * size, (95 + 70 * (act ? arc : 0)) * size, L.glow * 0.3 + (act ? arc * 0.8 : 0), cool);
    ctx.save();
    const gulp = (1 + 0.16 * Math.sin(Math.min(1, s.gulp / 0.35) * Math.PI) * alive) * (act?.kind === 'puff' ? 1 + 0.42 * Math.min(1, arc * 2.2) : act?.kind === 'hide' ? 1 - 0.2 * Math.min(1, arc * 2) : 1);
    if (act) { // each has its own way of taking a compliment
      const ease = at * at * (3 - 2 * at); ctx.translate(s.x, s.y);
      if (act.kind === 'flip') { ctx.translate(0, -90 * arc * size); ctx.rotate(-ease * TAU * Math.sign(s.turn || 1)); } else if (act.kind === 'roll') ctx.scale(1, Math.cos(ease * TAU) || 0.01); else if (act.kind === 'spin') ctx.scale(Math.cos(ease * TAU * 2) || 0.01, 1);
      else if (act.kind === 'snap') ctx.translate(34 * arc * Math.sign(s.turn || 1), 0); else if (act.kind === 'hop') ctx.translate(0, -Math.abs(Math.sin(at * TAU)) * 34 * size);
      ctx.translate(-s.x, -s.y);
    }
    if (s.move === 'crawl') {
      const foot = s.c.genes.species === 'conch' ? -2 : -6;
      ctx.translate(s.x, s.y + foot * size + alive * Math.abs(Math.sin(s.phase * 2)) * -2.5);
      ctx.scale((s.turn || 0.01) * gulp, gulp + alive * Math.sin(s.phase * 2) * 0.02); wave(ctx, img, w, h);
    } else if (s.move === 'float') {
      const pulse = alive * Math.sin(s.phase * 1.3) * 0.045;
      ctx.translate(s.x, s.y + alive * Math.sin(s.phase * 0.8) * 7); ctx.scale((s.turn || 0.01) * (1 + pulse) * gulp, (1 - pulse) * gulp);
      wave(ctx, img, w, h, { phase: s.phase, amp: alive * 9 * size, vertical: true, slices: smooth ? 7 : 5 });
    } else {
      const tilt = clamp(s.vy / 160, -0.4, 0.4) * Math.sign(s.turn) + (s.mood === 'dire' ? 0.3 * Math.sign(s.turn) : 0);
      ctx.translate(s.x, s.y); ctx.rotate(tilt * Math.min(1, Math.abs(s.turn))); ctx.scale((s.turn || 0.01) * gulp, gulp);
      wave(ctx, img, w, h, { phase: s.phase * 1.7, amp: alive * (s.asleep ? 0.45 : 1) * (SWAY[s.c.genes.species] ?? 8) * size, slices: (s.c.genes.species === 'moray' ? 3 : 0) + (smooth ? 8 : 5) });
    }
    ctx.restore();
  }
  /** Shown affection, it does the thing it does. */
  function react(s) {
    wakeUp(s); onNoise('pet', s.c); if (s.act) return; const kind = bodyOf(s.c.genes).touch; s.act = { kind, t: 0 }; if (reduced) { s.act = null; return; }
    if (kind === 'ink') for (let i = 0; i < 9; i++) inks.push({ x: s.x - s.face * (20 + i * 7), y: s.y + (hash(clock + i) - 0.5) * 40, vx: -s.face * (20 + i * 9), vy: (hash(i + clock) - 0.5) * 30, r: 12 + hash('i' + i) * 14, t: 0 });
    if (kind === 'dart') s.wiggle = 1; else if (kind !== 'glow') s.wiggle = 0.4; puff(s.x, s.y - 20, 5);
    sparks.push({ x: s.x, y: s.y - 60 * s.look, heart: true, t: 0, r: 11 });
  }
  /** A small sign over somebody's head, drawn once at the size it will be seen. `box` is x, y, w, h. */
  function badge(key, [x, y, w, h], draw) {
    const scale = k * fine * Math.min(2, sharp); key += scale; let img = itemCache.get(key);
    if (!img) { const [c, p] = paper(w * scale, h * scale); p.scale(scale, scale); p.translate(-x, -y); draw(p); itemCache.set(key, img = c); }
    ctx.drawImage(img, x, y, w, h);
  }
  const drawZ = (c) => { c.fillStyle = '#cfe6ea'; c.textAlign = 'center'; c.font = '700 28px "Barlow Condensed", sans-serif'; c.fillText('z', 0, 0); };
  function drawBubble(c, kind) {
    c.lineJoin = c.lineCap = 'round'; c.fillStyle = kind === 'dire' ? '#f0553d' : '#d9e6df'; c.strokeStyle = INK; c.lineWidth = 3.4;
    c.beginPath(); c.moveTo(-10, 14); c.lineTo(-19, 28); c.lineTo(4, 18); c.bezierCurveTo(28, 18, 28, -20, 2, -20); c.bezierCurveTo(-26, -20, -26, 10, -10, 14); c.closePath(); c.fill(); c.stroke();
    if (kind === 'hungry') { c.fillStyle = '#f28f3b'; c.lineWidth = 2; for (const [a, b] of [[-9, 2], [2, -8], [11, 4]]) { c.beginPath(); c.arc(a, b, 4.4, 0, TAU); c.fill(); c.stroke(); } }
    else if (kind === 'dire') { c.fillStyle = '#fff7dc'; c.fillRect(-2, -13, 6, 15); c.fillRect(-2, 6, 6, 6); }
    else if (kind === 'rattled') { c.lineWidth = 3; c.beginPath(); c.moveTo(-14, 0); c.lineTo(-7, -8); c.lineTo(-1, 4); c.lineTo(6, -8); c.lineTo(14, 2); c.stroke(); }
    else { c.fillStyle = '#e8553d'; c.fillRect(-2, -11, 6, 20); c.fillRect(-9, -4, 20, 6); }
  }
  // Who needs something, readable from across the room.
  function drawMood(s) {
    if (s.id === focusId || !onScreen(s.x, 60)) return;
    const c = s.c, kind = s.mood === 'dire' ? 'dire' : c.stress >= 50 ? 'rattled' : s.mood === 'poor' ? 'ill' : s.mood === 'hungry' ? 'hungry' : null;
    if (s.huff > 0) { ctx.strokeStyle = '#ff806a'; ctx.lineWidth = 4; ctx.lineCap = ctx.lineJoin = 'round'; ctx.globalAlpha = Math.min(1, s.huff * 2); const a = s.x, b = s.y - 66 * s.look; ctx.beginPath(); ctx.moveTo(a - 16, b); ctx.lineTo(a - 8, b - 14); ctx.lineTo(a, b); ctx.lineTo(a + 8, b - 14); ctx.lineTo(a + 16, b); ctx.stroke(); ctx.globalAlpha = 1; return; }
    if (s.asleep && !kind) {
      for (let i = 0; i < 3; i++) { const t = (clock * 0.28 + i / 3 + hash(s.id)) % 1; ctx.globalAlpha = Math.sin(t * Math.PI) * 0.75; const q = (15 + t * 13) / 28; ctx.save(); ctx.translate(s.x + 24 * s.look + t * 26 + Math.sin(t * 6) * 5, s.y - 46 * s.look - t * 48); ctx.scale(q, q); badge('z', [-12, -24, 24, 30], drawZ); ctx.restore(); }
      ctx.globalAlpha = 1; return;
    }
    if (!kind) return;
    const cycle = (clock + s.phase * 0.02 + hash(s.id) * 9) % 9; if (!reduced && kind !== 'dire' && cycle > 4.5) return;
    const size = s.look * 1.1, pop = reduced || kind === 'dire' ? 1 : clamp(Math.min(cycle, 4.5 - cycle) * 6, 0, 1), x = s.x + 40 * size, y = s.y - 74 * size - 8, sway = reduced ? 0 : Math.sin(clock * 2 + s.phase * 0.1) * 0.05;
    ctx.save(); ctx.translate(x, y); ctx.scale(pop * 0.8 || 0.01, pop * 0.8 || 0.01); ctx.rotate(sway);
    badge(kind, [-28, -24, 54, 56], (c) => drawBubble(c, kind));
    ctx.restore();
  }
  function drawTag(s) {
    if (!onScreen(s.x, 40)) return;
    const size = s.look * 1.1, own = s.c.owner === reef.me?.id; ctx.font = '700 21px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(s.c.name).width + 20, x = clamp(s.x, cam + w / 2 + 6, cam + vw / k - w / 2 - 6), y = Math.min(s.y + 62 * size + 12, H - 24);
    ctx.save(); ctx.translate(x, y); ctx.scale(1 / Z, 1 / Z); ctx.fillStyle = 'rgba(5,16,20,.82)'; ctx.beginPath(); ctx.roundRect(-w / 2, -15, w, 29, 8); ctx.fill(); ctx.fillStyle = own ? '#ffa257' : '#dcebe5'; ctx.fillText(s.c.name, 0, 1); ctx.restore(); ctx.textBaseline = 'alphabetic';
  }
  const pictureOf = (it, size) => {
    const key = `${it.kind}${size.toFixed(1)}`; let img = itemCache.get(key);
    if (!img) itemCache.set(key, img = steep(itemSprite((c) => {
      c.globalAlpha = 0.3; c.fillStyle = INK; c.beginPath(); c.ellipse(4, 3, 62, 9, 0, 0, TAU); c.fill(); c.globalAlpha = 1; it.art(c);
      if (it.sway) { c.fillStyle = L.sand[it.z > 0.45 ? 1 : 0]; c.beginPath(); c.moveTo(-56, 13); c.quadraticCurveTo(-30, -7, 0, -5); c.quadraticCurveTo(34, -8, 58, 13); c.fill(); } // bedded in, not balanced on top
    }, k * fine * (Math.round(size * 10) / 10), true)));
    return img;
  };
  function drawItem(it) {
    const size = itemSize(it.z) * (it.big ?? 1), x = it.x * W, y = groundY(it.z) + 8, w = itemBox.w * size, h = itemBox.h * size;
    if (!onScreen(x, w / 2)) return;
    const img = pictureOf(it, size), smooth = dprCap > 1;
    if (it.lit) shine(x - 24 * size, y - 70 * size, 130 * size, L.glow * (reduced || clock % 4 < 2.6 ? 0.75 : 0.12)); // on, mostly
    if (it.kind === 'lighthouse' || it.egg) shine(x, y - (it.egg ? 50 : 122) * size, (it.egg ? 115 : 80) * size, L.glow * (0.5 + (reduced ? 0 : 0.08 * Math.sin(clock * 1.3 + x))));
    it.push = (it.push ?? 0) * 0.955;
    ctx.save(); ctx.translate(x, y);
    if (it.sway && current) ctx.rotate(current * (it.rope ? 0.035 : 0.085));
    if (it.born != null) { const t = (clock - it.born) / 0.55 - 1; if (t >= 0) delete it.born; else { const e = Math.max(0.02, 1 + 2.7 * t * t * t + 1.7 * t * t); ctx.scale(e, e); } }
    if (it.egg && !reduced) ctx.rotate(Math.sin(clock * 9) * 0.05 * Math.max(0, Math.sin(clock * 0.9)) * (0.6 + it.done) + Math.sin(clock * 26) * 0.13 * eggShake);
    ctx.save(); ctx.translate(0, -h * (itemBox.foot / itemBox.h - 0.5));
    if (it.sway && !reduced) wave(ctx, img, w, h, { phase: clock * (1.1 + gale() * 2) + x / 90 + it.push * 0.05, amp: it.push * 0.6 + (11 + gale() * 16) * (it.rope ? 0.4 : 1), vertical: true, fromTop: true, slices: smooth ? 5 : 4 }); else wave(ctx, img, w, h);
    ctx.restore();
    if (it.rope) {
      const t = clamp((clock - it.rope) / 0.4, 0, 1), a = 60 * size, up = -66 * size * (reduced ? 1 : 1 + Math.sin(t * Math.PI) * 0.35);
      ctx.lineCap = 'round'; for (const [col, lw] of [[INK, 9], ['#e6c88f', 4.4]]) { ctx.strokeStyle = col; ctx.lineWidth = lw * size; ctx.beginPath(); ctx.moveTo(-a, 2); ctx.quadraticCurveTo(-a * 0.35, up * 1.25, 0, up * 0.8); ctx.quadraticCurveTo(a * 0.35, up * 1.25, a, 2); ctx.stroke(); }
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.fillStyle = '#e8553d'; for (const q of [-a, a]) { ctx.beginPath(); ctx.rect(q - 5 * size, -9 * size, 10 * size, 16 * size); ctx.fill(); ctx.stroke(); }
    }
    ctx.restore();
  }

  // ---- What turns up by itself ------------------------------------------
  /** Where the giant is: back and forth, unhurried, going right off the edge each way before it turns round. */
  function whereabouts() {
    if (reduced) return [cam + vw / k / 2, giant.y, 1];
    const run = W + giant.long * 1.5, t = ((clock - giant.from) * 34 + giant.long * 0.45) % (run * 2), out = t < run;
    return [-giant.long * 0.75 + (out ? t : run * 2 - t), giant.y + Math.sin(clock * 0.21) * 34, out ? 1 : -1];
  }
  function drawGiant() {
    if (!giant || !VISITOR_ART[giant.kind]) return;
    const [x, y, face] = whereabouts(), size = giant.long / 300, w = visitorBox.w * size, h = visitorBox.h * size; if (!onScreen(x, w / 2)) return;
    giant.img ??= visitorSprite(giant.kind, Math.min(4, size * k * Math.min(fine, 1.5)));
    shine(x, y, giant.long * 0.62, 0.2 + L.glow * 0.12, cool);
    ctx.save(); ctx.globalAlpha = 0.9; ctx.translate(x, y); ctx.rotate(Math.cos(clock * 0.21) * 0.03 * face); ctx.scale(face, 1);
    wave(ctx, giant.img, w, h, { phase: clock * 1.1, amp: reduced ? 0 : giant.long * (giant.kind === 'manta' || giant.kind === 'leatherback' ? 0.012 : 0.03), slices: 9 });
    ctx.restore();
  }
  /** Potters about near the back, and comes up for air. */
  function calfAt() {
    const run = W * 0.6, t = ((reduced ? 9 : clock - calf.from) * 15) % (run * 2), out = t < run;
    return [W * 0.2 + (out ? t : run * 2 - t), 490 - calf.stage * 12 + Math.sin(clock * 0.17) * 80, out ? 1 : -1];
  }
  function drawCalf() {
    if (!calf) return; const [x, y, face] = calfAt(), size = CALF_SIZE[calf.stage], { w, h } = boxOf(CALF); if (!onScreen(x, w * size / 2)) return;
    calf.img ??= sprite(CALF, Math.min(3, k * fine * size * 1.1), { trim: true });
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.cos(clock * 0.17) * 0.12 * face); ctx.scale(face, 1); wave(ctx, calf.img, w * size, h * size, { phase: clock * 1.9, amp: reduced ? 0 : 7 * size }); ctx.restore();
  }
  const shellAt = (q) => [q.x * W, groundY(q.z) + 4];
  function drawShells() {
    for (const q of shells) {
      const [x, y] = shellAt(q); if (!onScreen(x, 40)) continue;
      ctx.fillStyle = L.sand[q.z > 0.45 ? 0 : 1]; ctx.strokeStyle = 'rgba(4,16,20,.55)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x - 25, y + 5); ctx.quadraticCurveTo(x - 10, y - 15, x + 3, y - 12); ctx.quadraticCurveTo(x + 17, y - 9, x + 25, y + 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e9d9b6'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 1, y - 9, 6.5, Math.PI * 1.02, TAU * 0.99); ctx.closePath(); ctx.fill(); ctx.stroke(); // just the edge of it, showing
      const t = reduced ? 0.5 : ((clock + q.wink) % 5) / 1.1; if (t < 1) { const r = Math.sin(t * Math.PI) * 13, a = x + 6, b = y - 17; shine(a, b, r * 2.4, 0.6); ctx.fillStyle = '#fff6d8'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const v = i * TAU / 8, o = i % 2 ? r * 0.24 : r; ctx.lineTo(a + Math.cos(v) * o, b + Math.sin(v) * o); } ctx.fill(); }
    }
  }
  const bottleAt = (b) => { const t = reduced ? 0 : clock; return [b.x * W + Math.sin(t * 0.09 + b.sway) * 90, visTop + (vw < 820 ? 104 : 84) + b.sway * 14 + Math.sin(t * 0.9 + b.sway) * 7, Math.sin(t * 0.7 + b.sway) * 0.22 - 0.12]; };
  function drawBottles() {
    for (const b of bottles) {
      const [x, y, tilt] = bottleAt(b); if (!onScreen(x, 60)) continue;
      if (!b.read) shine(x, y, 74 + (reduced ? 0 : Math.sin(clock * 2 + b.sway) * 8), 0.55);
      ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.lineJoin = ctx.lineCap = 'round'; ctx.globalAlpha = b.read ? 0.72 : 1; drawBottle(ctx); ctx.restore();
    }
  }
  /** Something fresh out of the sand, held up to the light. */
  function drawTreat() {
    const t = (clock - treat.at) / 2.6; if (t > 1 || reduced) { treat = null; return; }
    const rise = 1 - (1 - Math.min(1, t * 2.4)) ** 3, y = treat.y - 20 - rise * 130; ctx.save(); shine(treat.x, y - 50, 120 * rise, 0.75 * (1 - t)); ctx.globalAlpha = Math.min(1, (1 - t) * 4); ctx.translate(treat.x, y); ctx.scale(0.35 + rise * 0.6, 0.35 + rise * 0.6); ctx.rotate(Math.sin(t * 9) * 0.1 * (1 - t)); ctx.lineJoin = ctx.lineCap = 'round'; SHELL_ART[treat.kind](ctx); ctx.restore();
  }

  // ---- Weather and other people's problems ------------------------------
  // 0 when calm, rising to 1 as a storm closes in.
  const gale = () => { const e = reef?.event; if (e?.kind !== 'storm') return 0; const left = e.endsAt - reef.now - clockSince(); return clamp(1 - left / (e.endsAt - e.at), 0.15, 1); };
  let reefAt = 0; const clockSince = () => performance.now() - reefAt;
  const streaks = Array.from({ length: 30 }, (_, i) => ({ y: hash('k' + i), v: 260 + hash('v' + i) * 420, o: hash('o' + i) * 4000, l: 40 + hash('l' + i) * 130 }));
  const litter = Array.from({ length: 9 }, (_, i) => ({ y: 0.12 + hash('dy' + i) * 0.7, v: 190 + hash('dv' + i) * 260, o: hash('do' + i) * 3000, c: ['#7fae4b', '#3f7f56', '#e8b04a', '#f0893a'][i % 4], r: 7 + hash('dr' + i) * 7 }));
  const growth = Array.from({ length: 26 }, (_, i) => { const edge = i % 4, a = (Math.floor(i / 4) + 0.2 + hash('g' + i) * 0.6) / 6.5; return { x: edge === 0 || edge === 1 ? a : edge === 2 ? hash('gx' + i) * 0.05 : 1 - hash('gx' + i) * 0.05, y: edge === 0 ? hash('gy' + i) * 0.05 : edge === 1 ? 1 - hash('gy' + i) * 0.1 : a, r: 0.06 + hash('gr' + i) * 0.065, c: i % 3, n: 5 + (i % 3), order: hash('go' + i), drip: edge === 0 }; }).sort((a, b) => a.order - b.order);
  /** Algae on the inside of the glass, cut from paper like everything else. One picture, repainted only when somebody scrubs. */
  function paintSlime(done) {
    const q = Math.min(fine, 1.5), [c, x] = paper(vw * q, vh * q), size = clamp(Math.max(vw, vh * 0.75), 440, 860), keep = growth.slice(0, Math.ceil(growth.length * (1 - done)));
    x.scale(q, q); x.lineJoin = 'round';
    const blob = (b, grow) => { x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = b.r * size * grow * (1 + 0.15 * Math.sin(a * b.n + b.order * 9) + 0.06 * Math.sin(a * 11 + b.order * 20)); x.lineTo(b.x * vw + Math.cos(a) * r, b.y * vh + Math.sin(a) * r); } x.closePath(); };
    x.fillStyle = 'rgba(70,92,24,.26)'; x.globalAlpha = 1 - done; x.fillRect(0, 0, vw, vh); x.globalAlpha = 1;
    for (const b of keep) if (b.drip) for (let i = -1; i <= 1; i++) { const a = b.x * vw + i * b.r * size * 0.55, l = b.r * size * (1.5 + hash(b.order + i) * 1.3); for (const [col, w] of [[INK, 11], ['#2f441a', 6]]) { x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, 0); x.bezierCurveTo(a + 10, l * 0.4, a - 10, l * 0.7, a + 4, l); x.stroke(); } }
    for (const b of keep) { blob(b, 1); x.lineWidth = 7; x.strokeStyle = INK; x.stroke(); }
    for (const b of keep) { blob(b, 1); x.fillStyle = ['#33491b', '#3c5521', '#2a3d18'][b.c]; x.fill(); }
    for (const b of keep) { blob(b, 0.62); x.fillStyle = ['#40591f', '#4b6727', '#34491b'][b.c]; x.fill(); x.fillStyle = 'rgba(225,245,190,.16)'; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(b.x * vw + (hash(b.order + 'a' + i) - 0.5) * b.r * size, b.y * vh + (hash(b.order + 'b' + i) - 0.5) * b.r * size, 1.6 + i, 0, TAU); x.fill(); } }
    return c;
  }
  function drawSponge(x, y) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.3); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.fillStyle = '#fff7dc'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-30 - hash('f' + i) * 26, (i - 2.5) * 20, 9 + hash('ff' + i) * 9, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.roundRect(-34, -54, 58, 108, 13); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e8553d'; ctx.beginPath(); ctx.roundRect(8, -54, 20, 108, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c98f2c'; for (const [a, b, r] of [[-20, -32, 5], [-8, -10, 4], [-22, 8, 6], [-6, 30, 5], [-22, 38, 3]]) { ctx.beginPath(); ctx.arc(a, b, r, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function weather() {
    const e = reef?.event; if (!e && !wipe) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (e?.kind === 'storm') {
      const g = gale();
      ctx.fillStyle = `rgba(4,12,15,${(g * 0.34).toFixed(3)})`; ctx.fillRect(0, 0, vw, vh);
      if (reduced) return;
      ctx.strokeStyle = `rgba(215,235,232,${(0.1 + g * 0.2).toFixed(3)})`; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); for (const s of streaks.slice(0, 8 + g * 22)) { const x = ((s.o + clock * s.v) % (vw + 400)) - 200, y = s.y * vh * 0.86 + Math.sin(clock + s.o) * 8; ctx.moveTo(x, y); ctx.lineTo(x + s.l * (0.5 + g), y + s.l * 0.12); } ctx.stroke();
      ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
      for (const s of litter.slice(0, 3 + g * 6)) { const x = ((s.o + clock * s.v * (0.6 + g)) % (vw + 500)) - 250, y = s.y * vh + Math.sin(clock * 2 + s.o) * 26, r = s.r; ctx.save(); ctx.translate(x, y); ctx.rotate(clock * 3 + s.o); ctx.fillStyle = s.c; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r, r, 0); ctx.quadraticCurveTo(0, r, -r, 0); ctx.fill(); ctx.stroke(); ctx.restore(); }
      const bolt = clock % 13; if (bolt < 0.9) { ctx.fillStyle = `rgba(255,250,235,${(0.16 * (1 - bolt / 0.9) * (0.4 + g * 0.6)).toFixed(3)})`; ctx.fillRect(0, 0, vw, vh); } // one slow flash, never a strobe
    } else if (e?.kind === 'bloom') {
      slime ??= paintSlime(e.done / e.need);
      const drift = reduced ? 0 : Math.sin(clock * 0.7) * 3; ctx.drawImage(slime, -4 + drift, -4, vw + 8, vh + 8);
    }
    if (wipe) {
      const t = wipe.t / 1.3, x = lerp(-60, vw + 70, t * t * (3 - 2 * t));
      ctx.save(); ctx.beginPath(); ctx.rect(x, 0, vw, vh); ctx.clip(); ctx.drawImage(wipe.from, -4, -4, vw + 8, vh + 8); ctx.restore(); drawSponge(x, vh * (0.5 + 0.3 * Math.sin(wipe.t * 15)));
    }
  }
  const heart = (x, y, r) => { ctx.fillStyle = '#ff6f91'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 2, y - r * 0.2, x - r * 0.9, y - r * 1.5, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.9, y - r * 1.5, x + r * 2, y - r * 0.2, x, y + r); ctx.fill(); ctx.stroke(); };
  /** Glowing plankton, stirred up by fingers, and the rings a tap leaves. The Indian River Lagoon does this for real. */
  function drawTouch() {
    ctx.globalCompositeOperation = 'lighter';
    for (const p of sparks) if (!p.heart) shine(p.x, p.y, p.r * (1 + p.t), (1 - p.t / p.life) * (0.35 + L.glow * 0.5), cool);
    if (lure) shine(lure[0], lure[1], 130 + Math.sin(clock * 3) * 14, 0.4, cool);
    ctx.globalCompositeOperation = 'source-over'; ctx.lineWidth = 2.4;
    for (const r of rings) {
      if (r.surface) {
        const a = 3 + r.t * r.v;
        ctx.globalAlpha = 0.52 * (1 - r.t / r.life); ctx.strokeStyle = '#dffdf4'; ctx.beginPath(); ctx.ellipse(r.x, r.y, a, a * 0.3, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
        continue;
      }
      ctx.strokeStyle = `rgba(170,245,230,${(0.6 * (1 - r.t / 0.9)).toFixed(3)})`; ctx.beginPath(); ctx.arc(r.x, r.y, 12 + r.t * r.v, 0, TAU); ctx.stroke(); }
    for (const p of inks) { ctx.globalAlpha = 0.24 * (1 - p.t / 2.6); ctx.fillStyle = '#0a0b12'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.t), 0, TAU); ctx.fill(); }
    for (const p of sparks) if (p.heart) { ctx.globalAlpha = Math.min(1, (1.2 - p.t) * 2); heart(p.x + Math.sin(p.t * 6) * 8, p.y - p.t * 70, p.r); }
    ctx.globalAlpha = 1;
  }
  function drawHearts() {
    for (const s of swimmers.values()) {
      const o = s.c.seeing && s.c.id < s.c.seeing && swimmers.get(s.c.seeing); if (!o || Math.hypot(o.x - s.x, o.y - s.y) > 260) continue;
      for (let i = 0; i < 3; i++) {
        const t = reduced ? 0.3 + i * 0.2 : (clock * 0.22 + i / 3) % 1, x = (s.x + o.x) / 2 + Math.sin(t * 7 + i * 2) * 16, y = Math.min(s.y, o.y) - 40 - t * 110, r = 9 + i * 2;
        ctx.globalAlpha = Math.min(1, (1 - t) * 2); heart(x, y, r);
      }
      ctx.globalAlpha = 1;
    }
  }
  function drawGhost() {
    const size = itemSize(0.5), x = ghost.x * W, y = groundY(0.5) + 8, w = itemBox.w * size, h = itemBox.h * size, bob = reduced ? 0 : Math.sin(clock * 5) * 5;
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#9ff0e0'; ctx.lineWidth = 4; ctx.setLineDash([12, 9]); ctx.lineDashOffset = reduced ? 0 : -clock * 16; ctx.beginPath(); ctx.ellipse(0, 2, 78 * size, 17 * size, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 0.92; ctx.save(); ctx.translate(0, h / 2 - h * itemBox.foot / itemBox.h + bob - 8); wave(ctx, pictureOf({ kind: ghost.kind, art: ghost.art, z: 0.5 }, size), w, h); ctx.restore(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#ff9a4a'; ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineJoin = 'round';
    for (const q of [-1, 1]) { ctx.beginPath(); ctx.moveTo(q * 100 * size, -30); ctx.lineTo(q * 84 * size, -46); ctx.lineTo(q * 84 * size, -14); ctx.closePath(); ctx.fill(); ctx.stroke(); } // it slides sideways
    ctx.restore();
  }

  // ---- Frame ------------------------------------------------------------
  function draw() { const exact = cam; cam = Math.round(cam * k * dpr * Z) / (k * dpr * Z); drawAll(); cam = exact; } // sand and residents move by the same whole pixels, or they shiver against each other
  function drawAll() {
    if (Z > 1) steady(); lens();
    const s = k * dpr;
    lay(far, cam * 0.3);
    lens(s); ctx.translate(-cam * 0.45, -visTop); drawSchool(); ctx.translate(-cam * 0.55, 0); drawGiant();
    lens(); lay(mid, cam * 0.62);
    lens(s); ctx.translate(0, -visTop); drawShafts(1);
    ctx.fillStyle = `rgba(${L.beam},.2)`; ctx.beginPath(); ctx.moveTo(0, visTop); for (let x = 0; x <= vw / k + 30; x += 30) ctx.lineTo(x, visTop + 9 + Math.sin(x / 46 + (reduced ? 0 : clock * 1.4)) * (3.5 + gale() * 6)); ctx.lineTo(vw / k + 30, visTop); ctx.fill(); // the waterline
    lens(); lay(near, cam);
    lens(s); ctx.translate(-cam, -visTop); drawNet(); drawShadow(); drawGrass();
    drawMotes();
    const back = [...items.values()].sort((a, b) => a.z - b.z);
    drawCalf();
    const all = [...swimmers.values()];
    for (const it of back) if (it.z < 0.55) drawItem(it);
    for (const c of all) if (c.move === 'crawl' && c.z < 0.5 && c.id !== focusId) drawSwimmer(c);
    for (const c of free) if (c.id !== focusId) drawSwimmer(c);
    for (const p of pellets) { ctx.fillStyle = p.c; ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); ctx.stroke(); }
    for (const it of back) if (it.z >= 0.55) drawItem(it);
    drawShells(); drawBottles();
    for (const c of all) if (c.move === 'crawl' && c.z >= 0.5 && c.id !== focusId) drawSwimmer(c);
    for (const d of dust) { ctx.globalAlpha = 1 - d.t / 0.8; ctx.fillStyle = L.sand[1]; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * (1 + d.t), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
    for (const p of crumbs) { ctx.globalAlpha = 1 - p.t / 0.42; ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 3, 3); }
    ctx.globalAlpha = 1;
    for (const b of bubbles) {
      const r = b.r * (1 + 0.31 * clamp((720 - b.y) / (720 - visTop), 0, 1));
      ctx.drawImage(bubble, b.x - r, b.y - r, r * 2, r * 2);
    }
    drawTouch(); drawHearts(); if (treat) drawTreat();
    if (dprCap > 1) { lens(s); ctx.translate(0, -visTop); drawShafts(0.32, 0.7); }
    lens(); ctx.globalAlpha = 0.82; lay(front, cam * 1.35 + frontPad - current * 10); ctx.globalAlpha = 1;
    drawVeil();
    weather();
    lens(s); ctx.translate(-cam, -visTop); // labels stay legible whatever the weather
    if (focusId && swimmers.has(focusId)) drawSwimmer(swimmers.get(focusId));
    if (!ghost && reef?.me) for (const c of all) drawMood(c);
    for (const c of all) if (c.id !== focusId && (tagged.has(c.id) || c.id === hoverId)) drawTag(c);
    if (ghost) drawGhost();
    if (fade) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 - fade.t; ctx.drawImage(fade.img, 0, 0, canvas.width, canvas.height); ctx.globalAlpha = 1; }
    if (dim > 0.01) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(3,10,13,${(dim * 0.94).toFixed(3)})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  }
  // A passing swell, with quiet water between swells.
  function surge(t) {
    const u = t % 13;
    return u < 5 ? Math.sin(Math.PI * u / 5) ** 2 * (t % 26 < 13 ? 1 : -1) : 0;
  }
  const breathe = new Set(['manatee', 'dolphin', 'greenturtle', 'softshell', 'alligator']);
  function trail(s) {
    if (clock < s.trailAt) return;
    const air = breathe.has(s.c.genes.species);
    s.trailAt = clock + (air ? 12 : 3) * (1 + Math.random());
    if (s.asleep || s.dozing || s.act || s.x < cam + ox / Z / k || s.x > cam + (ox + vw) / Z / k) return;
    const top = visTop + oy / Z / k, bottom = top + (vh - cover) / Z / k;
    if (s.y < top || s.y > bottom) return;
    if (air) {
      const x = s.x + s.turn * 58 * s.look;
      for (let i = 0; i < 3 && bubbles.length < 18; i++) bubbles.push({ x: x - i * 4 * s.turn, y: s.y - 10 * s.look - i * 10, r: 2 + i, v: 78 + i * 12 });
    } else if (s.move === 'crawl' ? Math.abs(s.vx) > 3 : s.c.genes.species === 'stingray' && s.y > 585) {
      const y = s.move === 'crawl' ? groundY(s.z) : 728;
      if (y <= bottom) for (let i = -1; i <= 1 && dust.length < 12; i++) dust.push({ x: s.x + i * 9, y, vx: i * 16 - s.vx * 0.3, vy: -24 - Math.random() * 18, r: 3 + Math.random() * 3, t: 0 });
    }
  }
  // Something went over the sun. Soften the outline just once, on a little scrap of canvas.
  const overhead = {
    pelican: 'M18 40 L44 34 Q35 18 24 8 Q54 10 62 32 L76 31 L82 36 L110 40 L80 43 L62 46 Q54 70 24 72 Q35 62 44 46 Z',
    boat: 'M14 24 L70 24 Q96 26 116 40 Q96 54 70 56 L14 56 L14 46 L6 46 L6 34 L14 34 Z',
    ray: 'M6 40 L52 37 Q64 29 65 6 Q78 19 100 34 Q110 40 100 46 Q78 61 65 74 Q64 51 52 43 Z'
  };
  const later = () => clock + 120 + Math.random() * 120;
  let shadow = null, shadowAt = later();
  function drawShadow() {
    if (reduced || lightName === 'night' || lightName === 'storm') { shadow = null; return; }
    if (!shadow && clock >= shadowAt) {
      const kind = place.id === 'swamp' ? 'boat' : place.id === 'spring' ? 'pelican' : Math.random() < 0.5 ? 'pelican' : place.id === 'keys' || place.id === 'wreck' ? 'ray' : 'boat';
      const [img, x] = paper(124, 80);
      x.filter = 'blur(3px)'; x.fillStyle = INK; x.fill(new Path2D(overhead[kind]));
      shadow = { img, from: clock, speed: kind === 'boat' ? 145 : 235, way: Math.random() < 0.5 ? 1 : -1 };
      shadowAt = later();
    }
    if (!shadow) return;
    const d = (clock - shadow.from) * shadow.speed, x = shadow.way > 0 ? d - 180 : W + 180 - d;
    if (d >= W + 360) { shadow = null; return; }
    if (!onScreen(x, 180)) return;
    ctx.save(); ctx.globalAlpha = 0.15 * Math.sin(Math.min(1, d / 440, (W + 360 - d) / 440) * Math.PI / 2) ** 2;
    ctx.translate(x, 809); ctx.scale(shadow.way, 1); ctx.drawImage(shadow.img, -174, -74, 348, 148); ctx.restore();
  }
  const awake = (location.hostname === '127.0.0.1' || location.hostname === 'localhost') && new URLSearchParams(location.search).has('awake');
  const nextFrame = (fn) => (awake ? setTimeout(() => fn(performance.now()), 16) : requestAnimationFrame(fn));
  function tick(ms) {
    raf = 0; if (reduced || (!awake && document.hidden)) { last = 0; return; }
    const raw = last ? (ms - last) / 1000 : 0.016, dt = Math.min(0.05, raw); last = ms; clock += dt; current = surge(clock);
    if (raw < 0.25) { slow = lerp(slow, raw, 0.05); strain = raw > 0.024 ? strain + raw : Math.max(0, strain - raw * 0.7); if (strain > 2 && dprCap > 1 && moving <= 0) { dprCap = fine > 1.5 ? 1.5 : 1; strain = 0; resize(true); } } // struggling phone: draw fewer pixels
    if (fade && (fade.t += dt / 0.9) >= 1) fade = null;
    scatter(dt);
    for (const s of swimmers.values()) { step(s, dt); trail(s); }
    for (const p of [...pellets]) { p.y += 46 * dt; p.x += Math.sin(clock * 3 + p.y / 20) * 10 * dt; if (p.y > 760) pellets.splice(pellets.indexOf(p), 1); }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i]; b.y -= b.v * dt; b.x += Math.sin(clock * 3.2 + b.r * 2 + b.y / 100) * 14 * dt;
      if (b.y >= visTop + 5) continue;
      bubbles.splice(i, 1);
      if (rings.length < 24) rings.push({ x: b.x, y: visTop + 5, t: 0, life: 0.36, v: 36, surface: true });
    }
    for (const [list, life] of effects) for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; p.t += dt; if (p.vx != null) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97; } if (p.t > (life ?? p.life ?? 1.2)) list.splice(i, 1); }
    if (unzoom) { Z = lerp(Z, 1, Math.min(1, dt * 7)); if (Z < 1.01) { Z = 1; unzoom = false; } steady(); if (Z === 1) sharpen(); }
    for (const d of [...dust]) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 40 * dt; if (d.t > 0.8) dust.splice(dust.indexOf(d), 1); }
    if (Math.random() < dt * 0.7 && bubbles.length < 26) bubbles.push({ x: (place.vent && Math.random() < 0.6 ? W / 2 : W - 240) + Math.random() * 20, y: 690, r: 2 + Math.random() * 6, v: 50 + Math.random() * 40 });
    eggShake = Math.max(0, eggShake - dt); if (wipe && (wipe.t += dt) > 1.3) wipe = null;
    if (waking) { dim = Math.max(0, dim - dt * 0.8); if (!dim) waking = false; } // eyes adjusting
    if (camGoal != null) { cam = lerp(cam, camGoal, Math.min(1, dt * camRate)); if (Math.abs(cam - camGoal) < 1) { camGoal = null; camRate = 5; } } else if (!drag && Math.abs(slide) > 12) { const was = cam + ox; pan(-slide * dt * k * Z, 0); slide = cam + ox === was ? 0 : slide * Math.exp(-dt * 6); moving = 0.3; } // let go and it settles quickly
    moving = Math.max(0, moving - dt);
    if (ghost && drag) { const px = drag.px, push = px < 54 ? -1 : px > vw - 54 ? 1 : 0; if (push) { cam = clamp(cam + push * 420 * dt, 0, maxCam()); carry(px); } }
    sharpness(); draw(); raf ||= nextFrame(tick); // resize() above may have booked the next frame already: never run two loops
  }
  function redraw() {
    if (!far || !reef) return;
    if (raf) return;
    if (reduced) raf = nextFrame(() => { raf = 0; draw(); }); else { last = 0; raf = nextFrame(tick); }
  }
  const puff = (x, y, n) => { if (!reduced) for (let i = 0; i < n; i++) bubbles.push({ x: x + (Math.random() - 0.5) * 60, y: y + (Math.random() - 0.5) * 40, r: 2 + Math.random() * 8, v: 60 + Math.random() * 90 }); };

  // ---- Fingers ----------------------------------------------------------
  //   tap the water      rings, and anyone close jumps
  //   drag               look around, and nothing else happens. Where the whole tank already fits, the current follows you
  //   press and hold     they come over, and follow you around
  //   hold a resident    pet it. Each kind has its own response
  //   two fingers        zoom
  // None of it costs an action or changes the reef. It's just nice.
  const HOLD_MS = 300, fingers = new Map();
  let drag = null, pinch = null, holdTimer = 0, rubbed = 0;
  const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const carry = (px) => { ghost.x = clamp((px / k + cam) / W, 0.04, 0.96); };
  const flat = () => { if (Z === 1) return; if (reduced) { Z = 1; ox = oy = 0; sharpen(); } else unzoom = true; };
  const between = () => { const [[a, b], [c, d]] = [...fingers.values()]; return [(a + c) / 2, (b + d) / 2, Math.max(20, Math.hypot(a - c, b - d))]; };
  function letGo() { clearTimeout(holdTimer); lure = null; const s = held && swimmers.get(held.id); held = null; if (s) { aim(s, s.c); s.wait = 0; } }
  function take(s, where) { held = { id: s.id, at: where }; lure = null; rubbed = 0; hoverId = null; react(s); navigator.vibrate?.(8); redraw(); }
  function ripple(x, y) { onNoise('tap'); if (reduced) return; rings.push({ x, y, v: 190, t: 0, life: 0.9 }, { x, y, v: 110, t: 0, life: 0.9 }); glitter(x, y, 7); }
  function glitter(x, y, n, vx = 0, vy = 0) { for (let i = 0; i < n && sparks.length < 90; i++) sparks.push({ x: x + (Math.random() - 0.5) * 44, y: y + (Math.random() - 0.5) * 44, vx: vx * 0.12 + (Math.random() - 0.5) * 34, vy: vy * 0.12 + (Math.random() - 0.5) * 34, r: 9 + Math.random() * 20, life: 0.8 + Math.random(), t: 0 }); }
  /** Anyone within reach leaves, briefly. */
  function scare(x, y, reach) {
    if (reduced) return;
    for (const s of swimmers.values()) { const dx = s.x - x, dy = s.y - y, d = Math.hypot(dx, dy) || 1; if (d > reach || s.id === held?.id) continue; s.shy = 0.7; s.wait = 0; s.tx = clamp(s.x + dx / d * 300, 60, W - 60); if (s.move !== 'crawl') s.ty = clamp(s.y + dy / d * 200, visTop + 110, 700); }
  }
  function stir(x, y, vx, vy) {
    if (reduced) return;
    glitter(x, y, Math.hypot(vx, vy) > 60 ? 2 : 1, vx, vy);
    for (const s of swimmers.values()) { const near = 1 - Math.hypot(s.x - x, s.y - y) / 140; if (near > 0 && s.id !== held?.id && s.move !== 'crawl') { s.vx += vx * 0.05 * near; s.vy += vy * 0.05 * near; } }
    for (const it of items.values()) if (it.sway) { const near = 1 - Math.abs(it.x * W - x) / 130; if (near > 0 && y > groundY(it.z) - 230) it.push = clamp((it.push ?? 0) + vx * 0.02 * near, -34, 34); }
    if (Math.hypot(vx, vy) > 1300) scare(x, y, 130);
  }

  canvas.addEventListener('pointerdown', (e) => {
    const [px, py] = at(e); fingers.set(e.pointerId, [px, py]); canvas.setPointerCapture?.(e.pointerId); slide = 0; camGoal = null; camRate = 5; unzoom = false;
    if (fingers.size === 2 && !ghost && reef?.me) { letGo(); drag = null; const [mx, my, d] = between(); pinch = { mx, my, d, z: Z }; return; }
    if (fingers.size > 1) return;
    const on = reef?.me && !ghost && !feedTo ? swimmers.get(hit(...toWorld(px, py)).creature) : null;
    drag = { x: px, y: py, px, py, lt: e.timeStamp, moved: false, held: false, on };
    if (ghost) { carry(px); redraw(); return; }
    if (reduced || !reef?.me || feedTo) return;
    clearTimeout(holdTimer); holdTimer = setTimeout(() => { if (!drag || drag.moved) return; drag.held = true; const where = toWorld(drag.px, drag.py); if (drag.on) take(drag.on, where); else { lure = where; glitter(...where, 12); navigator.vibrate?.(8); redraw(); } }, HOLD_MS);
  });
  canvas.addEventListener('pointermove', (e) => {
    const [px, py] = at(e); if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [px, py]);
    if (pinch) { if (fingers.size < 2) return; const [mx, my, d] = between(); if (!reduced) moving = 0.3; pan(mx - pinch.mx, my - pinch.my); pinch.mx = mx; pinch.my = my; zoomAt(pinch.z * d / pinch.d, mx, my); redraw(); return; }
    if (!drag) {
      if (e.pointerType !== 'mouse' || ghost || feedTo || !reef?.me) return;
      const on = hit(...toWorld(px, py)), id = on.creature ?? null;
      canvas.style.cursor = Object.keys(on).length ? 'pointer' : ''; if (id !== hoverId) { hoverId = id; redraw(); } return;
    }
    if (fingers.size > 1) return;
    const dt = Math.max(0.008, (e.timeStamp - drag.lt) / 1000), dx = px - drag.px, dy = py - drag.py; drag.px = px; drag.py = py; drag.lt = e.timeStamp;
    if (ghost) { if (reduced) { const push = px < 54 ? -1 : px > vw - 54 ? 1 : 0; cam = clamp(cam + push * 14, 0, maxCam()); } carry(px); redraw(); return; }
    if (!drag.moved && Math.hypot(px - drag.x, py - drag.y) > 9) {
      drag.moved = true; clearTimeout(holdTimer);
      if (drag.on && !drag.held && !reduced && (e.pointerType === 'mouse' || (Z === 1 && maxCam() * k < 80))) { drag.held = true; take(drag.on, toWorld(px, py)); } // a mouse has other ways to scroll, so this can only be a rub
    }
    if (!drag.moved) return;
    const [x, y] = toWorld(px, py), vx = clamp(dx / Z / k / dt, -1800, 1800), vy = clamp(dy / Z / k / dt, -1800, 1800);
    if (held) { held.at = [x, y]; rubbed += Math.hypot(dx, dy); const s = swimmers.get(held.id); if (s && rubbed > 150) { rubbed = 0; react(s); } } else if (lure) lure = [x, y];
    else if (!drag.held && (Z > 1 || maxCam() * k > 1)) { pan(dx, dy); if (!reduced) { slide = lerp(slide, -vx, 0.5); moving = 0.3; } redraw(); return; } // looking around: the water stays calm
    stir(x, y, vx, vy); redraw();
  });
  canvas.addEventListener('pointerup', (e) => {
    fingers.delete(e.pointerId);
    if (pinch) { pinch = null; if (Z < 1.1) flat(); else sharpen(); redraw(); return; }
    const d = drag; drag = null; clearTimeout(holdTimer); if (!d || ghost) return;
    if (d.held) { letGo(); redraw(); return; }
    if (d.moved) { if (e.timeStamp - d.lt > 90) slide = 0; return; }
    const where = toWorld(...at(e));
    if (!reduced && !d.on) splash = where;
    if (feedTo) { ripple(...where); redraw(); feedTo(where); return; }
    const on = d.on ? { creature: d.on.id } : hit(...where);
    if (!on.creature) { ripple(...where); if (reef?.me) scare(...where, 190); redraw(); }
    onTap(on);
  });
  canvas.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }); // or the browser's late "click" lands on the card the tap just opened
  canvas.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); pinch = drag = null; letGo(); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press means something here
  canvas.addEventListener('pointerleave', () => { if (hoverId) { hoverId = null; redraw(); } });
  let settle = 0;
  canvas.addEventListener('wheel', (e) => {
    if (!reef?.me) return; e.preventDefault(); camGoal = null; unzoom = false; if (!reduced) moving = 0.3;
    if (e.ctrlKey) { zoomAt(Z * Math.exp(-clamp(e.deltaY, -60, 60) * 0.01), ...at(e)); clearTimeout(settle); settle = setTimeout(() => { sharpen(); redraw(); }, 200); } else if (Z > 1) pan(-e.deltaX, -e.deltaY); else pan(-(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY), 0);
    redraw();
  }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault();
    if (ghost) { ghost.x = clamp(ghost.x + d * 0.03, 0.04, 0.96); const x = ghost.x * W; if (x < cam + 80 || x > cam + vw / k - 80) cam = clamp(x - vw / k / 2, 0, maxCam()); } else cam = clamp(cam + d * 160, 0, maxCam());
    redraw();
  });
  function hit(x, y) {
    let best = null, bd = Infinity;
    for (const s of swimmers.values()) { const d = Math.hypot(s.x - x, (s.y - y) * 1.15), r = Math.max(30 / k, 62 * s.look); if (d < r && d < bd) { bd = d; best = s; } }
    if (best) return { creature: best.id };
    for (const q of shells) { const [a, b] = shellAt(q); if (Math.abs(a - x) < Math.max(34, 24 / k) && y > b - 40 && y < b + 26) return { shell: q.id }; }
    for (const b of bottles) { const [a, c] = bottleAt(b); if (Math.abs(a - x) < 58 && Math.abs(c - y) < Math.max(30, 24 / k)) return { bottle: b.id }; }
    for (const it of [...items.values()].sort((a, b) => b.z - a.z)) { const s = itemSize(it.z) * (it.big ?? 1); if (Math.abs(it.x * W - x) < 52 * s && y < groundY(it.z) + 14 && y > groundY(it.z) - (it.grave ? 66 : 130) * s) return it.egg ? { event: true } : it.grave ? { grave: it.grave } : it.landmark ? { landmark: it.landmark } : { item: it }; }
    if (calf) { const [a, b] = calfAt(), r = Math.max(30 / k, 70 * CALF_SIZE[calf.stage]); if (Math.hypot(a - x, b - y) < r) return { landmark: 'calf' }; }
    if (giant) { const [a, b] = whereabouts(); if (Math.abs(a - x) < giant.long * 0.45 && Math.abs(b - y) < giant.long * 0.17) return { visitor: giant.kind }; }
    return {};
  }

  new ResizeObserver(() => { const { clientWidth: a, clientHeight: b } = canvas; if (a && b && (a !== vw || b !== vh)) { resize(); if (reef) draw(); } }).observe(canvas); // sizing blanks the canvas: fill it before anyone sees
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (relight()) resize(); redraw(); } });
  setInterval(() => { if (!document.hidden && relight()) resize(); }, 60000);
  resize();

  /** Where to stand: the stretch of tank with the most going on, ours first. */
  function bestView() {
    const view = vw / k, all = [...swimmers.values()]; let best = maxCam() / 2, top = -1;
    for (let c = 0; c <= maxCam(); c += 40) { const n = all.reduce((t, s) => t + (s.x > c + 50 && s.x < c + view - 50 ? (s.c.owner === reef.me?.id ? 1.6 : 1) : 0), 0) - Math.abs(c - maxCam() / 2) / 4000; if (n > top) { top = n; best = c; } }
    return best;
  }
  const glide = (goal, rate = 5) => { if (reduced) cam = goal; else { camGoal = goal; camRate = rate; } redraw(); };

  return {
    setReef,
    setReduced(v) { if (v === reduced) return; reduced = v; if (v) { shadow = splash = null; darting = false; for (const d of dart) d.x = d.y = d.vx = d.vy = 0; current = 0; moving = slide = 0; sharpness(); crumbs.length = pellets.length = bubbles.length = dust.length = sparks.length = rings.length = inks.length = 0; wipe = null; fade = null; letGo(); if (waking) { waking = false; dim = 0; } } setTimeout(redraw, 30); },
    /** Lights out, until arrive(). */
    dark() { dim = 1; waking = false; redraw(); },
    arrive() {
      flat(); const goal = bestView(); clearTimeout(tagTimer);
      tagged = new Set([...swimmers.values()].filter((s) => s.c.owner === reef.me?.id).map((s) => s.id)); tagTimer = setTimeout(() => { tagged = new Set(); redraw(); }, 6500);
      if (reduced) { dim = 0; cam = goal; } else { waking = true; cam = clamp(goal + (goal > maxCam() / 2 ? -1 : 1) * vw / k * 0.7, 0, maxCam()); }
      glide(goal, 1.7);
    },
    /** Pixels at the bottom hidden by a sheet, so nobody performs behind it. */
    setCover(px) { cover = px > 60 && vw < 820 ? px : 0; if (reef && !reef.me) for (const s of swimmers.values()) { aim(s, s.c); if (reduced && s.move !== 'crawl') s.y = clamp(s.y, visTop + 150, lowest()); } redraw(); },
    release(id) { flat(); const s = swimmers.get(id); if (!s) return; if (!reduced) { s.x = cam + vw / k / 2; s.y = visTop - 50; s.tx = s.x + 60; s.ty = s.move === 'crawl' ? groundY(s.z) - 30 : 470; s.vy = 200; s.wait = 0; s.wiggle = 1; puff(s.x, visTop + 150, 26); onNoise('splash'); } else { cam = clamp(s.x - vw / k / 2, 0, maxCam()); } clearTimeout(tagTimer); tagged = new Set([id]); tagTimer = setTimeout(() => { tagged = new Set(); redraw(); }, 6500); redraw(); },
    /** The next touch of the water goes to `fn` instead. Pass null to stop waiting. */
    awaitTouch(fn) { feedTo = fn; hoverId = null; canvas.style.cursor = fn ? 'crosshair' : ''; if (fn) letGo(); },
    middle: () => toWorld(vw / 2, vh * 0.35),
    feed(ids, [x, y]) { const set = new Set(ids); for (const s of swimmers.values()) s.eats = set.has(s.id); if (!reduced) for (let i = 0; i < 34; i++) pellets.push({ x: x + (Math.random() - 0.5) * 230, y: Math.min(y, 640) + (Math.random() - 0.7) * 110, r: 3.6 + Math.random() * 3, c: ['#f0893a', '#e0614a', '#e8b04a'][i % 3] }); setTimeout(() => { for (const s of swimmers.values()) s.eats = false; }, 14000); redraw(); },
    /** Something came out of the sand at this spot. */
    dug(id, kind) { const q = shells.find((o) => o.id === id); onNoise('dig'); if (!q || reduced) return; const [x, y] = shellAt(q); treat = { kind, x, y, at: clock }; glitter(x, y - 50, 14); for (let i = 0; i < 9; i++) dust.push({ x: x + (i - 4) * 9, y, vx: (i - 4) * 30, vy: -50 - Math.random() * 60, r: 5 + Math.random() * 7, t: 0 }); redraw(); },
    /** Bring the next thing worth finding into view. */
    showShell() { const q = shells[0]; if (q) this.lookAt(q.x); return !!q; },
    jolt(id) { const s = swimmers.get(id); if (s) { this.lookAt(s.x / W); s.wiggle = 1.6; aim(s, s.c); s.wait = 0; puff(s.x, s.y, 12); redraw(); } },
    focus(id, px = 0) {
      flat(); letGo();
      const was = swimmers.get(focusId); if (was?.home) { [was.x, was.y] = was.home; was.home = null; }
      if (was && !was.home && !reduced) { aim(was, was.c); was.wait = 0; }
      focusId = id; cover = id && vw < 820 ? px : 0; const s = swimmers.get(id);
      if (was !== s) { if (was) was.img = null; if (s) s.img = null; }
      if (s) { const goal = clamp(s.x - paneW() / k / 2, 0, maxCam()); if (reduced) { cam = goal; s.home = [s.x, s.y]; [s.x, s.y] = podium(s); } else camGoal = goal; }
      redraw();
    },
    /** Hold something over the sand while its owner makes up their mind. */
    ghost(g) { flat(); letGo(); ghost = g && { ...g, x: clamp((cam + vw / k / 2) / W, 0.04, 0.96) }; hoverId = null; canvas.style.cursor = g ? 'ew-resize' : ''; redraw(); },
    ghostX: () => ghost?.x,
    toRock(id) { const s = swimmers.get(id); if (s) this.lookAt(s.tx / W); },
    lookAt(x01) { flat(); glide(clamp(x01 * W - vw / k / 2, 0, maxCam())); },
    /** Move the whole tank somewhere else. Same animals, new view. */
    setPlace(id) { const next = placeOf(id); if (next === place) return; rememberView(); shadow = null; place = next; L = paletteFor(place.id, lightName); resize(); },
    palette: () => L,
    view: () => ({ place: place.id, light: lightName }),
    setHour(h) { forcedHour = h; if (relight()) resize(); },
    stats: () => ({ frameMs: +(slow * 1000).toFixed(1), dpr, W, light: lightName, place: place.id, cam: Math.round(cam), zoom: +Z.toFixed(2), touching: held ? 'pet' : lure ? 'call' : null, swimmers: [...swimmers.values()].map((s) => ({ id: s.id, px: (s.x - cam) * k * Z - ox, py: (s.y - visTop) * k * Z - oy, act: s.act?.kind ?? null, shy: !!s.shy, asleep: !!s.asleep, after: s.prey?.id ?? null, withPal: s.pal?.id ?? null, huff: s.huff > 0 })), shells: shells.map((q) => { const [x, y] = shellAt(q); return { id: q.id, px: (x - cam) * k * Z - ox, py: (y - 8 - visTop) * k * Z - oy }; }), bottles: bottles.map((b) => { const [x, y] = bottleAt(b); return { id: b.id, px: (x - cam) * k * Z - ox, py: (y - visTop) * k * Z - oy }; }), giant: giant && whereabouts().map(Math.round) }),
  };
}
