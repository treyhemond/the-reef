// The shared tank: a paper-cut world, 900 units tall. Desktops see all of it; phones pan.
import { INK, boxOf, sprite, wave, PLANT_ART, DECOR_ART, drawTombstone, drawStone, drawEgg, itemSprite, itemBox } from './art.js';
import { bodyOf, conditionOf } from './shared/parts.js';
import { LIGHT, lightAt, hourAt, passerby } from './light.js';

const H = 900, WIDE = 1600, TAU = Math.PI * 2, PANEL = 440; // PANEL: the side sheet on desktops
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const groundY = (z) => 742 + z * 66;
const lookSize = (size) => 0.3 + 0.75 * size;
const itemSize = (z) => 0.72 + z * 0.42;
const paper = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')]; };

export function createScene(canvas, { onTap = () => {} } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const swimmers = new Map(), items = new Map(), pellets = [], bubbles = [], dust = [];
  let W = WIDE, vw = 1, vh = 1, dpr = 1, dprCap = 2, k = 1, visTop = 0, cam = 0, camGoal = null, camRate = 5, slide = 0;
  let far, near, beamFill, reef = null, sign = null, focusId = null, hoverId = null, cover = 0, reduced = false, raf = 0, last = 0, clock = 0, slow = 0, strain = 0;
  let itemCache = new Map(), lightName = 'day', L = LIGHT.day, forcedHour = null, ghost = null, dim = 0, lampsOn = null, tagged = new Set(), tagTimer = 0;
  let slime = null, wipe = null, eggShake = 0, tied = 0;

  // ---- Painting the parts that never move -------------------------------
  const layer = (w) => { const [c, x] = paper(w * k * dpr, vh * dpr); x.scale(k * dpr, k * dpr); x.translate(0, -visTop); return [c, x]; };
  function wavyBand(x, w, y, amp, seed, color) {
    x.beginPath(); x.moveTo(-10, H + 10); x.lineTo(-10, y);
    for (let i = 0; i <= w + 40; i += 20) x.lineTo(i, y + Math.sin(i / (95 + seed * 13) + seed * 2.1) * amp + Math.sin(i / 41 + seed) * amp * 0.25);
    x.lineTo(w + 20, H + 10); x.closePath();
    x.save(); x.shadowColor = 'rgba(36,18,43,.24)'; x.shadowBlur = 0; x.shadowOffsetY = -5 * k * dpr; x.fillStyle = color; x.fill(); x.restore();
  }
  function speckle(x, w, y0, y1, n, color) { x.fillStyle = color; let q = n * 7 + 1; const rnd = () => (q = (q * 48271) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const a = rnd(), b = rnd(), r = 0.6 + rnd() * 1.5; x.fillRect(a * w, lerp(y0, y1, b), r, r); } }
  function rock(x, pts, fill, lw = 4) { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fillStyle = fill; x.fill(); if (lw) { x.lineWidth = lw; x.lineJoin = 'round'; x.strokeStyle = INK; x.stroke(); } }

  function paintFar() {
    const w = W, R = W - WIDE; let x; [far, x] = layer(w); // R: how far the right-hand furniture moves in when the tank is small
    x.fillStyle = L.top; x.fillRect(0, visTop - 10, w, H + 400);
    L.bands.forEach((c, i) => wavyBand(x, w, [95, 185, 290, 410, 545][i], [10, 13, 12, 14, 12][i], i, c));
    // The porthole. The public can see in; that's the arrangement.
    const px = W * 0.27, py = 372, pr = 92;
    x.fillStyle = 'rgba(36,18,43,.25)'; x.beginPath(); x.arc(px + 5, py + 10, pr + 20, 0, TAU); x.fill();
    x.fillStyle = L.pipeDark; x.beginPath(); x.arc(px, py, pr + 19, 0, TAU); x.fill();
    x.fillStyle = L.pipe; x.beginPath(); x.arc(px, py, pr + 12, 0, TAU); x.fill();
    x.fillStyle = L.pipeDark; for (let i = 0; i < 12; i++) { x.beginPath(); x.arc(px + Math.cos(i * TAU / 12) * (pr + 7), py + Math.sin(i * TAU / 12) * (pr + 7), 3.2, 0, TAU); x.fill(); }
    x.save(); x.beginPath(); x.arc(px, py, pr, 0, TAU); x.fillStyle = L.pane; x.fill(); x.clip();
    x.fillStyle = 'rgba(255,247,220,.35)'; x.beginPath(); x.moveTo(px - 70, py - 100); x.lineTo(px - 20, py - 100); x.lineTo(px - 90, py + 100); x.lineTo(px - 140, py + 100); x.fill();
    x.translate(px, py); x.scale(pr / 100, pr / 100); x.fillStyle = x.strokeStyle = L.shape; passerby(x, lightName); x.restore();
    x.globalAlpha = 0.24; x.fillStyle = L.bands[3]; x.beginPath(); x.arc(px, py, pr, 0, TAU); x.fill(); x.globalAlpha = 1; // seen through water
    // Old aquarium plumbing, half forgotten
    const p = 1290 + R;
    x.lineCap = 'butt'; x.strokeStyle = L.pipe; x.lineWidth = 44; x.beginPath(); x.moveTo(p, visTop - 20); x.lineTo(p, 430); x.quadraticCurveTo(p, 500, p + 70, 500); x.lineTo(p + 350, 500); x.stroke();
    x.strokeStyle = 'rgba(255,247,220,.12)'; x.lineWidth = 6; x.beginPath(); x.moveTo(p - 13, visTop - 20); x.lineTo(p - 13, 430); x.quadraticCurveTo(p - 10, 512, p + 70, 487); x.lineTo(p + 350, 487); x.stroke();
    x.fillStyle = L.pipeDark; for (const y of [150, 330]) x.fillRect(p - 32, y, 64, 20); x.fillRect(p + 180, 468, 20, 64);
    x.strokeStyle = L.pipeDark; x.lineWidth = 9; x.beginPath(); x.arc(p, 250, 38, 0, TAU); x.moveTo(p - 38, 250); x.lineTo(p + 38, 250); x.moveTo(p, 212); x.lineTo(p, 288); x.stroke();
    // Far arches and weed
    x.fillStyle = L.shape;
    x.beginPath(); x.moveTo(10, 900); x.lineTo(40, 640); x.quadraticCurveTo(80, 556, 170, 560); x.quadraticCurveTo(290, 552, 316, 640); x.lineTo(360, 900); x.lineTo(262, 900); x.quadraticCurveTo(256, 662, 176, 652); x.quadraticCurveTo(112, 656, 108, 900); x.closePath(); x.fill();
    const a2 = W * 0.6; x.beginPath(); x.moveTo(a2, 900); x.quadraticCurveTo(a2 + 30, 610, a2 + 130, 600); x.quadraticCurveTo(a2 + 240, 590, a2 + 280, 900); x.closePath(); x.fill();
    x.strokeStyle = L.shape; x.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const a = hash('w' + i) * w, h = 110 + hash('h' + i) * 170; x.lineWidth = 7 + hash('t' + i) * 7; x.beginPath(); x.moveTo(a, 860); x.bezierCurveTo(a - 24, 860 - h * 0.4, a + 24, 860 - h * 0.7, a + 6, 860 - h); x.stroke(); }
    wavyBand(x, w, 690, 14, 6, L.deep);
    speckle(x, w, visTop, 900, 1500, 'rgba(255,247,220,.13)'); speckle(x, w, visTop, 900, 800, 'rgba(36,18,43,.12)');
    beamFill = ctx.createLinearGradient(0, visTop, 0, 760); beamFill.addColorStop(0, `rgba(${L.beam},${L.beamA})`); beamFill.addColorStop(1, `rgba(${L.beam},0)`);
  }
  function paintNear() {
    const R = W - WIDE; let x; [near, x] = layer(W);
    wavyBand(x, W, 722, 9, 2, L.sand[0]); wavyBand(x, W, 772, 8, 4, L.sand[1]);
    for (let i = 0; i < 90; i++) { const a = hash('p' + i) * W, b = 738 + hash('q' + i) * 90, r = 2 + hash('r' + i) * 5; x.beginPath(); x.ellipse(a, b, r * 1.5, r, 0, 0, TAU); x.fillStyle = ['#f2c14e', '#c98ba4', '#5b3a63', '#e6b7a9'][i % 4]; x.globalAlpha = 0.7; x.fill(); }
    x.globalAlpha = 1; wavyBand(x, W, 836, 7, 3, L.sand[2]);
    // The big rock things keep turning up behind
    const l = L.rock, lit = L.rockLit, right = (pts) => pts.map(([a, b]) => [a + R, b]);
    rock(x, [[-20, 790], [-20, 560], [40, 520], [98, 548], [130, 610], [190, 632], [222, 700], [246, 776]], l); rock(x, [[-20, 562], [40, 523], [96, 549], [60, 580], [-20, 612]], lit, 0); rock(x, [[131, 613], [188, 634], [172, 664], [126, 650]], lit, 0);
    rock(x, right([[1370, 782], [1400, 700], [1452, 676], [1480, 604], [1540, 580], [1622, 612], [1622, 790]]), l); rock(x, right([[1482, 606], [1540, 583], [1622, 614], [1560, 634]]), lit, 0); rock(x, right([[1402, 703], [1450, 680], [1474, 690], [1430, 718]]), lit, 0);
    x.beginPath(); x.ellipse(88, 728, 44, 34, 0, 0, TAU); x.fillStyle = INK; x.fill();
    speckle(x, W, 720, 900, 700, 'rgba(255,247,220,.16)');
  }
  function paintSign() {
    if (!reef?.sign) { sign = null; return; }
    const s = k * dpr, [c, x] = paper(360 * s, 176 * s); x.scale(s, s); x.lineJoin = 'round';
    x.strokeStyle = INK; x.lineWidth = 5; x.setLineDash([9, 5]); x.beginPath(); x.moveTo(60, 0); x.lineTo(60, 40); x.moveTo(300, 0); x.lineTo(300, 40); x.stroke(); x.setLineDash([]);
    x.fillStyle = 'rgba(36,18,43,.28)'; x.beginPath(); x.moveTo(20, 48); x.lineTo(354, 42); x.lineTo(358, 166); x.lineTo(24, 172); x.fill();
    rock(x, [[14, 38], [346, 34], [350, 156], [18, 162]], '#f2c14e', 5);
    x.save(); x.clip(); x.fillStyle = 'rgba(255,247,220,.4)'; x.fillRect(0, 30, 360, 15); x.beginPath(); x.moveTo(52, 30); x.lineTo(110, 30); x.lineTo(60, 170); x.lineTo(2, 170); x.globalAlpha = 0.5; x.fill(); x.restore(); // enamel shine
    x.fillStyle = INK; for (const [a, b] of [[28, 51], [335, 47], [338, 144], [31, 149]]) { x.beginPath(); x.arc(a, b, 3.6, 0, TAU); x.fill(); }
    x.textAlign = 'center'; x.font = '700 48px "Barlow Condensed", sans-serif'; x.fillText('THE REEF', 182, 86);
    x.fillRect(34, 95, 298, 3);
    x.font = '500 21px "Barlow Condensed", sans-serif'; x.fillText('DAYS SINCE LAST INCIDENT', 146, 133);
    x.beginPath(); x.roundRect(256, 104, 74, 44, 5); x.fill();
    x.fillStyle = '#fff7dc'; x.beginPath(); x.roundRect(260, 108, 66, 36, 3); x.fill();
    x.fillStyle = '#b92f1c'; x.font = '700 38px "Barlow Condensed", sans-serif'; x.fillText(String(reef.sign.days), 293, 139);
    x.fillStyle = 'rgba(36,18,43,.55)'; x.fillRect(260, 125, 66, 1.8);
    sign = c;
  }
  const signAt = () => ({ x: W / 2 - 180, y: visTop - 2, w: 360, h: 176 });
  // Soft light for lanterns, bulbs and the night watch. Made once, stretched as needed.
  const [halo, hx] = paper(128, 128); { const g = hx.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,236,160,.9)'); g.addColorStop(0.4, 'rgba(255,226,140,.34)'); g.addColorStop(1, 'rgba(255,226,140,0)'); hx.fillStyle = g; hx.fillRect(0, 0, 128, 128); }
  const shine = (x, y, r, a) => { if (a <= 0.01) return; ctx.globalAlpha = a; ctx.drawImage(halo, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; };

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
  function resize(keepSprites = false) {
    vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight; fitWorld();
    dpr = Math.min(dprCap, devicePixelRatio || 1);
    k = Math.max(vh / H, vw / W);
    visTop = H - vh / k;
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    if (!keepSprites) for (const s of swimmers.values()) s.img = null;
    repaint(); cam = clamp(cam, 0, maxCam()); redraw();
  }
  function repaint() { itemCache = new Map(); slime = null; wipe = null; paintFar(); paintNear(); paintSign(); }
  function relight() {
    const next = reef?.event?.kind === 'storm' ? 'storm' : lightAt(forcedHour ?? hourAt((reef?.now ?? Date.now()) + (reef ? clockSince() : 0)));
    if (next === lightName) return false;
    lightName = next; L = LIGHT[next]; return true;
  }
  const maxCam = () => Math.max(0, W - vw / k);
  const toWorld = (px, py) => [px / k + cam, py / k + visTop];
  const lowest = () => (cover ? Math.max(visTop + 200, visTop + (vh - cover) / k - 90) : 640); // how deep to swim and still be seen
  const paneW = () => (vw >= 820 && focusId ? Math.max(200, vw - PANEL) : vw);

  // ---- Residents --------------------------------------------------------
  function setReef(next) {
    const first = !reef, was = reef;
    reef = next; reefAt = performance.now();
    if ([fitWorld(), relight()].some(Boolean)) resize(); // both must run
    const ids = new Set();
    for (const c of next.creatures) {
      if (c.status !== 'alive') continue;
      ids.add(c.id);
      const move = bodyOf(c.genes).move, z = hash(c.id + 'z');
      let s = swimmers.get(c.id);
      if (!s) {
        s = { id: c.id, move, z, x: 90 + hash(c.id) * (W - 180), y: move === 'crawl' ? groundY(z) - 30 : visTop + 190 + hash(c.id + 'y') * (lowest() - visTop - 190), vx: 0, vy: 0, face: hash(c.id + 'f') > 0.5 ? 1 : -1, turn: 0, phase: hash(c.id + 'p') * TAU, rest: 0, wait: 0, wiggle: 0, gulp: 0, blinkAt: 2 + hash(c.id + 'b') * 4 };
        s.turn = s.face; swimmers.set(c.id, s); aim(s, c);
      }
      if (s.key !== spriteKey(c)) s.img = null;
      const eloping = c.seeing && !s.c?.seeing, arrived = !s.c;
      s.c = c; if (eloping) { aim(s, c); s.wait = 0; if (reduced || first || arrived) { s.x = s.tx; s.y = s.ty; } }
      s.mood = conditionOf(c).mood; s.look = lookSize(c.size);
    }
    for (const id of swimmers.keys()) if (!ids.has(id)) swimmers.delete(id);
    const before = new Set(items.keys()); items.clear();
    const put = (it) => { items.set(it.id, it); if (!first && !reduced && was?.me && !before.has(it.id)) { it.born = clock; for (let i = 0; i < 9; i++) dust.push({ x: it.x * W + (i - 4) * 13, y: groundY(it.z) + 6, vx: (i - 4) * 26, vy: -30 - hash(it.id + i) * 60, r: 5 + hash(i + it.id) * 7, t: 0 }); } };
    for (const p of next.plants) put({ ...p, art: PLANT_ART[p.kind], sway: true });
    for (const d of next.decor) put({ ...d, art: DECOR_ART[d.kind] ?? drawStone });
    const e = next.event, old = was?.event;
    if (e?.kind === 'egg') { const done = e.done / e.need; put({ id: 'egg', egg: true, kind: `egg${e.done}`, x: e.x, z: 0.62, done, art: (c) => drawEgg(c, done) }); if (old?.id === e.id && e.done > old.done) { eggShake = 1.4; puff(e.x * W, groundY(0.62) - 60, 10); } }
    for (const g of next.graves.slice(0, 5)) if (next.now - g.diedAt < 6 * 864e5) put({ id: 'rip' + g.id, grave: g, kind: 'rip', x: 0.1 + hash(g.id + 'rip') * 0.8, z: 0.04, art: drawTombstone });
    // Storm: one more thing roped down for each turn somebody took
    tied = e?.kind === 'storm' ? e.done / e.need : 0;
    const loose = [...items.values()].filter((i) => !i.egg && !i.grave).sort((a, b) => hash(a.id + 'tie') - hash(b.id + 'tie')), had = old?.kind === 'storm' ? Math.ceil(loose.length * old.done / old.need) : 0;
    loose.slice(0, Math.ceil(loose.length * Math.min(1, tied))).forEach((it, i) => { it.rope = i >= had && !reduced ? clock : -9; });
    if (old?.kind === 'bloom' && (e?.id !== old.id || e.done > old.done)) { if (!reduced) wipe = { from: slime ?? paintSlime(old.done / old.need), t: 0 }; slime = null; }
    paintSign();
    if (first) cam = maxCam() / 2;
    redraw();
  }
  const spriteKey = (c) => `${JSON.stringify(c.genes)}${c.size.toFixed(2)}${c.hat}`;
  function pictures(s) {
    if (!s.img) {
      const scale = Math.min(3, k * dpr * s.look * 1.1);
      s.img = sprite(s.c.genes, scale, { hat: s.c.hat }); s.shut = sprite(s.c.genes, scale, { hat: s.c.hat, blink: true }); s.key = spriteKey(s.c);
    }
    return clock % 7 > s.blinkAt && clock % 7 < s.blinkAt + 0.13 ? s.shut : s.img;
  }
  function aim(s, c) {
    const mood = conditionOf(c).mood, r = Math.random;
    if (c.seeing) { // behind the big rock, more or less
      const left = hash([c.id, c.seeing].sort().join()) < 0.5, side = c.id < c.seeing ? -1 : 1;
      s.tx = (left ? 330 : W - 310) + side * 62 + (r() - 0.5) * 26; s.ty = s.move === 'crawl' ? groundY(s.z) - 30 : 610 + (r() - 0.5) * 40; s.rest = 3 + r() * 4; return;
    }
    const pal = c.friend && swimmers.get(c.friend); // friends drift back to each other
    if (pal && pal.c.status === 'alive' && r() < 0.6) { s.tx = clamp(pal.x + (r() < 0.5 ? -1 : 1) * (90 + r() * 40), 70, W - 70); s.ty = s.move === 'crawl' ? groundY(s.z) - 30 : clamp(pal.y + (r() - 0.5) * 70, visTop + 150, lowest()); s.rest = 1 + r() * 3; return; }
    s.tx = clamp(s.x + (r() - 0.5) * 900, 90, W - 90);
    if (s.move === 'crawl') { s.tx = clamp(s.x + (r() - 0.5) * 420, 70, W - 70); s.ty = groundY(s.z) - 30; s.rest = 1 + r() * 5; return; }
    const deep = lowest();
    s.ty = mood === 'dire' ? deep - r() * 40 : mood === 'hungry' && r() < 0.6 ? visTop + 150 + r() * 90 : lerp(visTop + 130, deep, r());
    s.rest = r() < 0.35 ? r() * 2.5 : 0;
    if (c.stress >= 50) s.rest = 0;
  }
  function step(s, dt) {
    const c = s.c;
    s.wiggle = Math.max(0, s.wiggle - dt); s.gulp = Math.max(0, s.gulp - dt);
    if (s.id === focusId) { // held up for inspection, clear of the plaque
      s.vx *= 0.9; s.vy = 0; s.phase += dt * 3; const [x, y] = podium(s), ease = Math.min(1, dt * 4);
      s.x = lerp(s.x + s.vx * dt, x, ease); s.y = lerp(s.y, y, ease); return;
    }
    const snack = pellets.length && s.eats && pellets.reduce((b, p) => (!b || Math.abs(p.x - s.x) + Math.abs(p.y - s.y) < Math.abs(b.x - s.x) + Math.abs(b.y - s.y) ? p : b), null);
    if (snack && s.move !== 'crawl') { s.tx = snack.x; s.ty = snack.y; s.wait = 0; if (Math.hypot(snack.x - s.x, snack.y - s.y) < 46) { pellets.splice(pellets.indexOf(snack), 1); s.wiggle = 0.6; s.gulp = 0.35; } }
    if (s.wait > 0) { s.wait -= dt; s.vx *= 0.94; s.vy *= 0.94; } else {
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy);
      if (d < 24) { s.wait = s.rest; aim(s, c); }
      let speed = s.move === 'crawl' ? 16 : s.move === 'float' ? 24 : 46;
      if (s.mood === 'dire') speed *= 0.4; else if (c.elder) speed *= 0.6; else if (c.stress >= 50) speed *= 2.2;
      if (c.seeing && d > 120) speed = s.move === 'crawl' ? 130 : 260; // eager
      if (snack) speed = 210; if (s.wiggle > 0.6) speed *= 3;
      s.vx = lerp(s.vx, dx / (d || 1) * speed, dt * 2); s.vy = lerp(s.vy, dy / (d || 1) * speed * (s.move === 'swim' ? 0.7 : 1), dt * 2);
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.move === 'crawl') s.y = lerp(s.y, groundY(s.z) - 30, dt * 1.6);
    if (Math.abs(s.vx) > 3) s.face = Math.sign(s.vx);
    s.turn = lerp(s.turn, s.face, Math.min(1, dt * 5));
    s.phase += dt * (2.2 + Math.hypot(s.vx, s.vy) * 0.055 + (s.wiggle > 0 ? 10 : 0));
  }
  const podium = (s) => [clamp(s.x, cam + (vw < 820 ? 90 : 140) / k, cam + (paneW() - (vw < 820 ? 90 : 140)) / k), cover ? visTop + (vh - cover) * 0.54 / k : s.move === 'crawl' ? s.y : clamp(s.y, visTop + 160, 600)];
  const onScreen = (x, w) => x > cam - w && x < cam + vw / k + w;
  function drawSwimmer(s) {
    const size = s.look * 1.1, box = boxOf(s.c.genes), w = box.w * size, h = box.h * size;
    if (!onScreen(s.x, w / 2)) return;
    const img = pictures(s), moving = reduced ? 0 : 1, fine = dprCap > 1, ground = groundY(s.z) + 6;
    // A flat shadow on the sand, fainter the higher it swims
    const near01 = clamp(1 - (ground - s.y) / 330, 0, 1); if (near01 > 0.05) { ctx.globalAlpha = 0.26 * near01; ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(s.x, ground, 44 * size * (0.6 + near01 * 0.4), 7 * size, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    if (L.glow && s.c.genes.topper === 'lantern') shine(s.x + 34 * size * s.turn, s.y - 46 * size, 105 * size, L.glow * 0.75);
    ctx.save();
    const gulp = 1 + 0.16 * Math.sin(Math.min(1, s.gulp / 0.35) * Math.PI) * moving;
    if (s.move === 'crawl') {
      const foot = s.c.genes.body === 'snail' ? 0 : -10;
      ctx.translate(s.x, s.y + foot * size + moving * Math.abs(Math.sin(s.phase * 2)) * -2.5);
      ctx.scale((s.turn || 0.01) * gulp, gulp + moving * Math.sin(s.phase * 2) * 0.02); ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else if (s.move === 'float') {
      const pulse = moving * Math.sin(s.phase * 1.3) * 0.045;
      ctx.translate(s.x, s.y + moving * Math.sin(s.phase * 0.8) * 7); ctx.scale((s.turn || 0.01) * (1 + pulse) * gulp, (1 - pulse) * gulp);
      wave(ctx, img, w, h, { phase: s.phase, amp: moving * 9 * size, vertical: true, slices: fine ? 7 : 5 });
    } else {
      const tilt = clamp(s.vy / 160, -0.4, 0.4) * Math.sign(s.turn) + (s.mood === 'dire' ? 0.3 * Math.sign(s.turn) : 0);
      ctx.translate(s.x, s.y); ctx.rotate(tilt * Math.min(1, Math.abs(s.turn))); ctx.scale((s.turn || 0.01) * gulp, gulp);
      wave(ctx, img, w, h, { phase: s.phase * 1.7, amp: moving * (s.c.genes.body === 'eel' ? 17 : 9) * size, slices: (s.c.genes.body === 'eel' ? 3 : 0) + (fine ? 8 : 5) });
    }
    ctx.restore();
    if (s.id === focusId) { ctx.strokeStyle = '#fff7dc'; ctx.lineWidth = 3; ctx.setLineDash([10, 9]); ctx.lineDashOffset = -clock * 14 * moving; ctx.beginPath(); ctx.arc(s.x, s.y, 74 * size, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
  }
  // Who needs something, readable from across the room.
  function drawMood(s) {
    if (s.id === focusId || !onScreen(s.x, 60)) return;
    const c = s.c, kind = s.mood === 'dire' ? 'dire' : c.stress >= 50 ? 'rattled' : s.mood === 'poor' ? 'ill' : s.mood === 'hungry' ? 'hungry' : null;
    if (!kind) return;
    const cycle = (clock + s.phase * 0.02 + hash(s.id) * 9) % 9; if (!reduced && kind !== 'dire' && cycle > 4.5) return;
    const size = s.look * 1.1, pop = reduced || kind === 'dire' ? 1 : clamp(Math.min(cycle, 4.5 - cycle) * 6, 0, 1), x = s.x + 40 * size, y = s.y - 74 * size - 8, sway = reduced ? 0 : Math.sin(clock * 2 + s.phase * 0.1) * 0.05;
    ctx.save(); ctx.translate(x, y); ctx.scale(pop || 0.01, pop || 0.01); ctx.rotate(sway);
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.fillStyle = kind === 'dire' ? '#e8553d' : '#fff7dc'; ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-10, 14); ctx.lineTo(-19, 28); ctx.lineTo(4, 18); ctx.bezierCurveTo(28, 18, 28, -20, 2, -20); ctx.bezierCurveTo(-26, -20, -26, 10, -10, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (kind === 'hungry') { ctx.fillStyle = '#f28f3b'; ctx.lineWidth = 2; for (const [a, b] of [[-9, 2], [2, -8], [11, 4]]) { ctx.beginPath(); ctx.arc(a, b, 4.4, 0, TAU); ctx.fill(); ctx.stroke(); } }
    else if (kind === 'dire') { ctx.fillStyle = '#fff7dc'; ctx.fillRect(-2, -13, 6, 15); ctx.fillRect(-2, 6, 6, 6); }
    else if (kind === 'rattled') { ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-7, -8); ctx.lineTo(-1, 4); ctx.lineTo(6, -8); ctx.lineTo(14, 2); ctx.stroke(); }
    else { ctx.fillStyle = '#e8553d'; ctx.fillRect(-2, -11, 6, 20); ctx.fillRect(-9, -4, 20, 6); }
    ctx.restore();
  }
  function drawTag(s) {
    if (!onScreen(s.x, 40)) return;
    const size = s.look * 1.1, own = s.c.owner === reef.me?.id; ctx.font = '700 21px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(s.c.name).width + 20, x = clamp(s.x, cam + w / 2 + 6, cam + vw / k - w / 2 - 6), y = Math.min(s.y + 62 * size + 12, H - 24);
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.02); ctx.fillStyle = INK; ctx.fillRect(-w / 2 + 2, -13, w, 30); ctx.fillStyle = own ? '#a8321f' : '#fff7dc'; ctx.fillRect(-w / 2, -15, w, 29); ctx.fillStyle = own ? '#fff7dc' : INK; ctx.fillText(s.c.name, 0, 1); ctx.restore(); ctx.textBaseline = 'alphabetic';
  }
  const pictureOf = (it, size) => {
    const key = `${it.kind}${size.toFixed(1)}`; let img = itemCache.get(key);
    if (!img) itemCache.set(key, img = itemSprite((c) => {
      c.globalAlpha = 0.3; c.fillStyle = INK; c.beginPath(); c.ellipse(4, 3, 62, 9, 0, 0, TAU); c.fill(); c.globalAlpha = 1; it.art(c);
      if (it.sway) { c.fillStyle = L.sand[it.z > 0.45 ? 1 : 0]; c.beginPath(); c.moveTo(-56, 13); c.quadraticCurveTo(-30, -7, 0, -5); c.quadraticCurveTo(34, -8, 58, 13); c.fill(); } // bedded in, not balanced on top
    }, k * dpr * (Math.round(size * 10) / 10)));
    return img;
  };
  function drawItem(it) {
    const size = itemSize(it.z), x = it.x * W, y = groundY(it.z) + 8, w = itemBox.w * size, h = itemBox.h * size;
    if (!onScreen(x, w / 2)) return;
    const img = pictureOf(it, size), fine = dprCap > 1;
    if (L.glow && (it.kind === 'bulbs' || it.kind === 'disco' || it.egg)) shine(x, y - (it.kind === 'bulbs' ? 100 : 50) * size, (it.kind === 'bulbs' ? 90 : 115) * size, L.glow * (0.5 + (reduced ? 0 : 0.08 * Math.sin(clock * 1.3 + x))));
    ctx.save(); ctx.translate(x, y);
    if (it.born != null) { const t = (clock - it.born) / 0.55 - 1; if (t >= 0) delete it.born; else { const e = Math.max(0.02, 1 + 2.7 * t * t * t + 1.7 * t * t); ctx.scale(e, e); } }
    if (it.egg && !reduced) ctx.rotate(Math.sin(clock * 9) * 0.05 * Math.max(0, Math.sin(clock * 0.9)) * (0.6 + it.done) + Math.sin(clock * 26) * 0.13 * eggShake);
    ctx.save(); ctx.translate(0, -h * (itemBox.foot / itemBox.h - 0.5));
    if (it.sway && !reduced) wave(ctx, img, w, h, { phase: clock * (1.1 + gale() * 2) + x / 90, amp: (11 + gale() * 16) * (it.rope ? 0.4 : 1), vertical: true, fromTop: true, slices: fine ? 5 : 4 }); else ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    if (it.rope) {
      const t = clamp((clock - it.rope) / 0.4, 0, 1), a = 60 * size, up = -66 * size * (reduced ? 1 : 1 + Math.sin(t * Math.PI) * 0.35);
      ctx.lineCap = 'round'; for (const [col, lw] of [[INK, 9], ['#e6c88f', 4.4]]) { ctx.strokeStyle = col; ctx.lineWidth = lw * size; ctx.beginPath(); ctx.moveTo(-a, 2); ctx.quadraticCurveTo(-a * 0.35, up * 1.25, 0, up * 0.8); ctx.quadraticCurveTo(a * 0.35, up * 1.25, a, 2); ctx.stroke(); }
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.fillStyle = '#e8553d'; for (const q of [-a, a]) { ctx.beginPath(); ctx.rect(q - 5 * size, -9 * size, 10 * size, 16 * size); ctx.fill(); ctx.stroke(); }
    }
    ctx.restore();
  }

  // ---- Weather and other people's problems ------------------------------
  // 0 when calm, rising to 1 as a storm closes in.
  const gale = () => { const e = reef?.event; if (e?.kind !== 'storm') return 0; const left = e.endsAt - reef.now - clockSince(); return clamp(1 - left / (e.endsAt - e.at), 0.15, 1); };
  let reefAt = 0; const clockSince = () => performance.now() - reefAt;
  const streaks = Array.from({ length: 30 }, (_, i) => ({ y: hash('k' + i), v: 260 + hash('v' + i) * 420, o: hash('o' + i) * 4000, l: 40 + hash('l' + i) * 130 }));
  const litter = Array.from({ length: 9 }, (_, i) => ({ y: 0.12 + hash('dy' + i) * 0.7, v: 190 + hash('dv' + i) * 260, o: hash('do' + i) * 3000, c: ['#8fb94b', '#3f8f5f', '#f28f3b', '#fff7dc'][i % 4], r: 7 + hash('dr' + i) * 7 }));
  const growth = Array.from({ length: 26 }, (_, i) => { const edge = i % 4, a = (Math.floor(i / 4) + 0.2 + hash('g' + i) * 0.6) / 6.5; return { x: edge === 0 || edge === 1 ? a : edge === 2 ? hash('gx' + i) * 0.05 : 1 - hash('gx' + i) * 0.05, y: edge === 0 ? hash('gy' + i) * 0.05 : edge === 1 ? 1 - hash('gy' + i) * 0.1 : a, r: 0.06 + hash('gr' + i) * 0.065, c: i % 3, n: 5 + (i % 3), order: hash('go' + i), drip: edge === 0 }; }).sort((a, b) => a.order - b.order);
  /** Algae on the inside of the glass, cut from paper like everything else. One picture, repainted only when somebody scrubs. */
  function paintSlime(done) {
    const q = Math.min(dpr, 1.5), [c, x] = paper(vw * q, vh * q), size = clamp(Math.max(vw, vh * 0.75), 440, 860), keep = growth.slice(0, Math.ceil(growth.length * (1 - done)));
    x.scale(q, q); x.lineJoin = 'round';
    const blob = (b, grow) => { x.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = b.r * size * grow * (1 + 0.15 * Math.sin(a * b.n + b.order * 9) + 0.06 * Math.sin(a * 11 + b.order * 20)); x.lineTo(b.x * vw + Math.cos(a) * r, b.y * vh + Math.sin(a) * r); } x.closePath(); };
    x.fillStyle = 'rgba(120,146,40,.2)'; x.globalAlpha = 1 - done; x.fillRect(0, 0, vw, vh); x.globalAlpha = 1;
    for (const b of keep) if (b.drip) for (let i = -1; i <= 1; i++) { const a = b.x * vw + i * b.r * size * 0.55, l = b.r * size * (1.5 + hash(b.order + i) * 1.3); for (const [col, w] of [[INK, 11], ['#5f7f2a', 6]]) { x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(a, 0); x.bezierCurveTo(a + 10, l * 0.4, a - 10, l * 0.7, a + 4, l); x.stroke(); } }
    for (const b of keep) { blob(b, 1); x.lineWidth = 7; x.strokeStyle = INK; x.stroke(); }
    for (const b of keep) { blob(b, 1); x.fillStyle = ['#7f9a2e', '#93ab3a', '#6a8428'][b.c]; x.fill(); }
    for (const b of keep) { blob(b, 0.62); x.fillStyle = ['#94ad3c', '#a9bf4c', '#7f9a2e'][b.c]; x.fill(); x.fillStyle = 'rgba(255,247,220,.55)'; for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(b.x * vw + (hash(b.order + 'a' + i) - 0.5) * b.r * size, b.y * vh + (hash(b.order + 'b' + i) - 0.5) * b.r * size, 1.6 + i, 0, TAU); x.fill(); } }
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
      ctx.fillStyle = `rgba(26,18,48,${(g * 0.24).toFixed(3)})`; ctx.fillRect(0, 0, vw, vh);
      if (reduced) return;
      ctx.strokeStyle = `rgba(255,247,220,${(0.16 + g * 0.24).toFixed(3)})`; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); for (const s of streaks.slice(0, 8 + g * 22)) { const x = ((s.o + clock * s.v) % (vw + 400)) - 200, y = s.y * vh * 0.86 + Math.sin(clock + s.o) * 8; ctx.moveTo(x, y); ctx.lineTo(x + s.l * (0.5 + g), y + s.l * 0.12); } ctx.stroke();
      ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
      for (const s of litter.slice(0, 3 + g * 6)) { const x = ((s.o + clock * s.v * (0.6 + g)) % (vw + 500)) - 250, y = s.y * vh + Math.sin(clock * 2 + s.o) * 26, r = s.r; ctx.save(); ctx.translate(x, y); ctx.rotate(clock * 3 + s.o); ctx.fillStyle = s.c; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r, r, 0); ctx.quadraticCurveTo(0, r, -r, 0); ctx.fill(); ctx.stroke(); ctx.restore(); }
      const bolt = clock % 13; if (bolt < 0.9) { ctx.fillStyle = `rgba(255,250,235,${(0.2 * (1 - bolt / 0.9) * (0.4 + g * 0.6)).toFixed(3)})`; ctx.fillRect(0, 0, vw, vh); } // one slow flash, never a strobe
    } else if (e?.kind === 'bloom') {
      slime ??= paintSlime(e.done / e.need);
      const drift = reduced ? 0 : Math.sin(clock * 0.7) * 3; ctx.drawImage(slime, -4 + drift, -4, vw + 8, vh + 8);
    }
    if (wipe) {
      const t = wipe.t / 1.3, x = lerp(-60, vw + 70, t * t * (3 - 2 * t));
      ctx.save(); ctx.beginPath(); ctx.rect(x, 0, vw, vh); ctx.clip(); ctx.drawImage(wipe.from, -4, -4, vw + 8, vh + 8); ctx.restore(); drawSponge(x, vh * (0.5 + 0.3 * Math.sin(wipe.t * 15)));
    }
  }
  function drawHearts() {
    for (const s of swimmers.values()) {
      const o = s.c.seeing && s.c.id < s.c.seeing && swimmers.get(s.c.seeing); if (!o || Math.hypot(o.x - s.x, o.y - s.y) > 260) continue;
      for (let i = 0; i < 3; i++) {
        const t = reduced ? 0.3 + i * 0.2 : (clock * 0.22 + i / 3) % 1, x = (s.x + o.x) / 2 + Math.sin(t * 7 + i * 2) * 16, y = Math.min(s.y, o.y) - 40 - t * 110, r = 9 + i * 2;
        ctx.globalAlpha = Math.min(1, (1 - t) * 2); ctx.fillStyle = '#e8553d'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 2, y - r * 0.2, x - r * 0.9, y - r * 1.5, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.9, y - r * 1.5, x + r * 2, y - r * 0.2, x, y + r); ctx.fill(); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  function drawGhost() {
    const size = itemSize(0.5), x = ghost.x * W, y = groundY(0.5) + 8, w = itemBox.w * size, h = itemBox.h * size, bob = reduced ? 0 : Math.sin(clock * 5) * 5;
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#fff7dc'; ctx.lineWidth = 4; ctx.setLineDash([12, 9]); ctx.lineDashOffset = reduced ? 0 : -clock * 16; ctx.beginPath(); ctx.ellipse(0, 2, 78 * size, 17 * size, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 0.92; ctx.drawImage(pictureOf({ kind: ghost.kind, art: ghost.art, z: 0.5 }, size), -w / 2, -h * itemBox.foot / itemBox.h + bob - 8, w, h); ctx.globalAlpha = 1;
    ctx.fillStyle = '#f2c14e'; ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineJoin = 'round';
    for (const q of [-1, 1]) { ctx.beginPath(); ctx.moveTo(q * 100 * size, -30); ctx.lineTo(q * 84 * size, -46); ctx.lineTo(q * 84 * size, -14); ctx.closePath(); ctx.fill(); ctx.stroke(); } // it slides sideways
    ctx.restore();
  }

  // ---- Frame ------------------------------------------------------------
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const s = k * dpr;
    ctx.drawImage(far, -Math.round(cam * 0.55 * s), 0);
    const spare = W * s - cam * 0.55 * s; if (spare < canvas.width) ctx.drawImage(far, Math.round(spare) - 1, 0);
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.translate(0, -visTop);
    if (lightName === 'night' && !reduced) { const t = (clock % 26) / 11; if (t < 1) { const x = lerp(-160, vw / k + 160, t), y = 400 + Math.sin(t * 9) * 90, a = Math.min(1, Math.min(t, 1 - t) * 6); shine(x, y, 210, 0.3 * a); shine(x, y, 95, 0.4 * a); } } // the night watch, checking
    ctx.fillStyle = beamFill;
    for (let i = 0; i < 4; i++) { // light from under the hood
      const a = i * 460 - cam * 0.35 + (reduced ? 0 : Math.sin(clock * 0.16 + i * 1.7) * 38);
      ctx.beginPath(); ctx.moveTo(a, visTop); ctx.lineTo(a + 130, visTop); ctx.lineTo(a - 90, 760); ctx.lineTo(a - 450, 760); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,247,220,.3)'; ctx.beginPath(); ctx.moveTo(0, visTop); for (let x = 0; x <= vw / k + 30; x += 30) ctx.lineTo(x, visTop + 9 + Math.sin(x / 46 + (reduced ? 0 : clock * 1.4)) * (3.5 + gale() * 6)); ctx.lineTo(vw / k + 30, visTop); ctx.fill(); // the waterline
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(near, -Math.round(cam * s), 0);
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.translate(-cam, -visTop);
    if (sign) { const g = signAt(); ctx.save(); ctx.translate(g.x + g.w / 2, g.y); if (!reduced) ctx.rotate(Math.sin(clock * (0.8 + gale() * 1.4)) * (0.007 + gale() * 0.05)); ctx.drawImage(sign, -g.w / 2, 0, g.w, g.h); ctx.restore(); }
    const back = [...items.values()].sort((a, b) => a.z - b.z);
    const all = [...swimmers.values()];
    for (const it of back) if (it.z < 0.55) drawItem(it);
    for (const c of all) if (c.move === 'crawl' && c.z < 0.5 && c.id !== focusId) drawSwimmer(c);
    for (const c of all) if (c.move !== 'crawl' && c.id !== focusId) drawSwimmer(c);
    for (const p of pellets) { ctx.fillStyle = p.c; ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); ctx.stroke(); }
    for (const it of back) if (it.z >= 0.55) drawItem(it);
    for (const c of all) if (c.move === 'crawl' && c.z >= 0.5 && c.id !== focusId) drawSwimmer(c);
    for (const d of dust) { ctx.globalAlpha = 1 - d.t / 0.8; ctx.fillStyle = L.sand[1]; ctx.beginPath(); ctx.arc(d.x, d.y, d.r * (1 + d.t), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
    ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(255,247,220,.6)';
    for (const b of bubbles) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke(); }
    drawHearts();
    const murk = (reef?.murk ?? 0) / 80;
    if (murk > 0.05) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(86,78,30,${(murk * 0.42).toFixed(3)})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    weather();
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.translate(-cam, -visTop); // labels stay legible whatever the weather
    if (focusId && swimmers.has(focusId)) drawSwimmer(swimmers.get(focusId));
    if (!ghost && reef?.me) for (const c of all) drawMood(c);
    for (const c of all) if (c.id !== focusId && (tagged.has(c.id) || c.id === hoverId)) drawTag(c);
    if (ghost) drawGhost();
    if (dim > 0.01) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgba(22,11,30,${(dim * 0.8).toFixed(3)})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  }
  function tick(ms) {
    raf = 0; if (reduced || document.hidden) { last = 0; return; }
    const raw = last ? (ms - last) / 1000 : 0.016, dt = Math.min(0.05, raw); last = ms; clock += dt;
    if (raw < 0.25) { slow = lerp(slow, raw, 0.05); strain = raw > 0.024 ? strain + raw : Math.max(0, strain - raw * 2); if (strain > 2 && dprCap > 1) { dprCap = dprCap > 1.5 ? 1.5 : 1; strain = 0; resize(true); } } // struggling phone: draw fewer pixels
    for (const s of swimmers.values()) step(s, dt);
    for (const p of [...pellets]) { p.y += 46 * dt; p.x += Math.sin(clock * 3 + p.y / 20) * 10 * dt; if (p.y > 760) pellets.splice(pellets.indexOf(p), 1); }
    for (const b of [...bubbles]) { b.y -= b.v * dt; b.x += Math.sin(clock * 2 + b.y / 24) * 12 * dt; if (b.y < visTop - 10) bubbles.splice(bubbles.indexOf(b), 1); }
    for (const d of [...dust]) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 40 * dt; if (d.t > 0.8) dust.splice(dust.indexOf(d), 1); }
    if (Math.random() < dt * 0.7 && bubbles.length < 26) bubbles.push({ x: W - 240 + Math.random() * 20, y: 690, r: 2 + Math.random() * 6, v: 50 + Math.random() * 40 });
    eggShake = Math.max(0, eggShake - dt); if (wipe && (wipe.t += dt) > 1.3) wipe = null;
    if (lampsOn != null) { const t = lampsOn += dt; dim = t < 0.14 ? 1 : t < 0.3 ? 0.45 : t < 0.52 ? 0.85 : Math.max(0, 0.6 - (t - 0.52) * 1.1); if (!dim) lampsOn = null; } // tubes catch on the second try
    if (camGoal != null) { cam = lerp(cam, camGoal, Math.min(1, dt * camRate)); if (Math.abs(cam - camGoal) < 1) { camGoal = null; camRate = 5; } } else if (Math.abs(slide) > 4) { cam = clamp(cam + slide * dt, 0, maxCam()); slide *= 0.94; }
    if (ghost && drag) { const px = drag.px, push = px < 54 ? -1 : px > vw - 54 ? 1 : 0; if (push) { cam = clamp(cam + push * 420 * dt, 0, maxCam()); carry(px); } }
    draw(); raf = requestAnimationFrame(tick);
  }
  function redraw() {
    if (!far || !reef) return;
    if (raf) return;
    if (reduced) raf = requestAnimationFrame(() => { raf = 0; draw(); }); else { last = 0; raf = requestAnimationFrame(tick); }
  }
  const puff = (x, y, n) => { if (!reduced) for (let i = 0; i < n; i++) bubbles.push({ x: x + (Math.random() - 0.5) * 60, y: y + (Math.random() - 0.5) * 40, r: 2 + Math.random() * 8, v: 60 + Math.random() * 90 }); };

  // ---- Fingers ----------------------------------------------------------
  let drag = null;
  const carry = (px) => { ghost.x = clamp((px / k + cam) / W, 0.04, 0.96); };
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, px: e.clientX, cam, moved: false, lx: e.clientX, lt: e.timeStamp }; slide = 0; camGoal = null; camRate = 5; canvas.setPointerCapture?.(e.pointerId); if (ghost) { carry(e.clientX); redraw(); } });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) {
      if (e.pointerType !== 'mouse' || ghost || !reef?.me) return;
      const r = canvas.getBoundingClientRect(), on = hit(...toWorld(e.clientX - r.left, e.clientY - r.top)), id = on.creature ?? null;
      canvas.style.cursor = Object.keys(on).length ? 'pointer' : ''; if (id !== hoverId) { hoverId = id; redraw(); } return;
    }
    drag.px = e.clientX;
    if (ghost) { if (reduced) { const push = e.clientX < 54 ? -1 : e.clientX > vw - 54 ? 1 : 0; cam = clamp(cam + push * 14, 0, maxCam()); } carry(e.clientX); redraw(); return; }
    if (Math.abs(e.clientX - drag.x) > 9 || Math.abs(e.clientY - drag.y) > 9) drag.moved = true;
    if (drag.moved) { cam = clamp(drag.cam - (e.clientX - drag.x) / k, 0, maxCam()); const dt = (e.timeStamp - drag.lt) / 1000; if (dt > 0.008) { slide = lerp(slide, -(e.clientX - drag.lx) / k / dt, 0.5); drag.lx = e.clientX; drag.lt = e.timeStamp; } redraw(); }
  });
  canvas.addEventListener('pointerup', (e) => {
    const d = drag; drag = null; if (!d || ghost) return;
    if (d.moved) { if (e.timeStamp - d.lt > 90) slide = 0; return; }
    const r = canvas.getBoundingClientRect(), [x, y] = toWorld(e.clientX - r.left, e.clientY - r.top);
    onTap(hit(x, y));
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('pointerleave', () => { if (hoverId) { hoverId = null; redraw(); } });
  canvas.addEventListener('wheel', (e) => { if (!maxCam()) return; e.preventDefault(); camGoal = null; cam = clamp(cam + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / k, 0, maxCam()); redraw(); }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault();
    if (ghost) { ghost.x = clamp(ghost.x + d * 0.03, 0.04, 0.96); const x = ghost.x * W; if (x < cam + 80 || x > cam + vw / k - 80) cam = clamp(x - vw / k / 2, 0, maxCam()); } else cam = clamp(cam + d * 160, 0, maxCam());
    redraw();
  });
  function hit(x, y) {
    let best = null, bd = Infinity;
    for (const s of swimmers.values()) { const d = Math.hypot(s.x - x, (s.y - y) * 1.15), r = Math.max(30 / k, 62 * s.look); if (d < r && d < bd) { bd = d; best = s; } }
    if (best) return { creature: best.id };
    const g = signAt(); if (sign && x > g.x && x < g.x + g.w && y > g.y + 30 && y < g.y + g.h) return { sign: true };
    for (const it of [...items.values()].sort((a, b) => b.z - a.z)) { const s = itemSize(it.z); if (Math.abs(it.x * W - x) < 52 * s && y < groundY(it.z) + 14 && y > groundY(it.z) - (it.grave ? 66 : 130) * s) return it.egg ? { event: true } : it.grave ? { grave: it.grave } : { item: it }; }
    return {};
  }

  new ResizeObserver(() => { const { clientWidth: a, clientHeight: b } = canvas; if (a && b && (a !== vw || b !== vh)) resize(); }).observe(canvas);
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
    setReduced(v) { if (v === reduced) return; reduced = v; if (v) { pellets.length = bubbles.length = dust.length = 0; wipe = null; if (lampsOn != null) { lampsOn = null; dim = 0; } } setTimeout(redraw, 30); },
    /** Lights out, until arrive(). */
    dark() { dim = 1; lampsOn = null; redraw(); },
    arrive() {
      const goal = bestView(); clearTimeout(tagTimer);
      tagged = new Set([...swimmers.values()].filter((s) => s.c.owner === reef.me?.id).map((s) => s.id)); tagTimer = setTimeout(() => { tagged = new Set(); redraw(); }, 6500);
      if (reduced) { dim = 0; cam = goal; } else { lampsOn = 0; cam = clamp(goal + (goal > maxCam() / 2 ? -1 : 1) * vw / k * 0.7, 0, maxCam()); }
      glide(goal, 1.7);
    },
    /** Pixels at the bottom hidden by a sheet, so nobody performs behind it. */
    setCover(px) { cover = px > 60 && vw < 820 ? px : 0; if (reef && !reef.me) for (const s of swimmers.values()) { aim(s, s.c); if (reduced && s.move !== 'crawl') s.y = clamp(s.y, visTop + 150, lowest()); } redraw(); },
    release(id) { const s = swimmers.get(id); if (!s) return; if (!reduced) { s.x = cam + vw / k / 2; s.y = visTop - 50; s.tx = s.x + 60; s.ty = s.move === 'crawl' ? groundY(s.z) - 30 : 470; s.vy = 200; s.wait = 0; s.wiggle = 1; puff(s.x, visTop + 150, 26); } else { cam = clamp(s.x - vw / k / 2, 0, maxCam()); } clearTimeout(tagTimer); tagged = new Set([id]); tagTimer = setTimeout(() => { tagged = new Set(); redraw(); }, 6500); redraw(); },
    feed(ids) { const set = new Set(ids); for (const s of swimmers.values()) s.eats = set.has(s.id); if (!reduced) for (let i = 0; i < 34; i++) pellets.push({ x: cam + vw / k * (0.12 + Math.random() * 0.76), y: visTop - 20 + Math.random() * 90, r: 3.6 + Math.random() * 3, c: ['#f28f3b', '#e8553d', '#f2c14e'][i % 3] }); setTimeout(() => { for (const s of swimmers.values()) s.eats = false; }, 14000); },
    jolt(id) { const s = swimmers.get(id); if (s) { this.lookAt(s.x / W); s.wiggle = 1.6; aim(s, s.c); s.wait = 0; puff(s.x, s.y, 12); redraw(); } },
    focus(id, px = 0) {
      const was = swimmers.get(focusId); if (was?.home) { [was.x, was.y] = was.home; was.home = null; }
      if (was && !was.home && !reduced) { aim(was, was.c); was.wait = 0; }
      focusId = id; cover = id && vw < 820 ? px : 0; const s = swimmers.get(id);
      if (s) { const goal = clamp(s.x - paneW() / k / 2, 0, maxCam()); if (reduced) { cam = goal; s.home = [s.x, s.y]; [s.x, s.y] = podium(s); } else camGoal = goal; }
      redraw();
    },
    /** Hold something over the sand while its owner makes up their mind. */
    ghost(g) { ghost = g && { ...g, x: clamp((cam + vw / k / 2) / W, 0.04, 0.96) }; hoverId = null; canvas.style.cursor = g ? 'ew-resize' : ''; redraw(); },
    ghostX: () => ghost?.x,
    toRock(id) { const s = swimmers.get(id); if (s) this.lookAt(s.tx / W); },
    lookAt(x01) { glide(clamp(x01 * W - vw / k / 2, 0, maxCam())); },
    setHour(h) { forcedHour = h; if (relight()) resize(); },
    stats: () => ({ frameMs: +(slow * 1000).toFixed(1), dpr, W, light: lightName, cam: Math.round(cam), swimmers: [...swimmers.values()].map((s) => ({ id: s.id, px: (s.x - cam) * k, py: (s.y - visTop) * k })) }),
  };
}
