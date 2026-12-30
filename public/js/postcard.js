// Pictures to send to the group chat. Drawn and shared on the phone; nothing is uploaded,
// and the invite link is never part of the picture.
import { paintView } from './places.js';
import { drawCreature, extent, itemSprite, drawTombstone, PLANT_ART } from './art.js';

const W = 1080, BONE = '#eaf4ee', PANEL = '#0c1d23', CITRUS = '#ff9a4a', SOFT = '#93adab', SIGN = '"Barlow Condensed", "Arial Narrow", sans-serif', TYPE = '"Courier Prime", "Courier New", monospace';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function band(x, y, amp, seed, color, bottom) {
  x.beginPath(); x.moveTo(0, bottom); for (let i = 0; i <= 36; i++) { const a = i / 36 * W; x.lineTo(a, y + Math.sin(a / 150 + seed * 2.1) * amp + Math.sin(a / 61 + seed) * amp * 0.35); } x.lineTo(W, bottom); x.closePath(); x.fillStyle = color; x.fill();
}
function water(x, h, sand, view) {
  if (view) return paintView(x, W, h, view.place, view.light, { sand, near: false });
  x.fillStyle = '#17595f'; x.fillRect(0, 0, W, h);
  ['#134c54', '#104149', '#0d363f', '#0a2c35', '#08242c'].forEach((c, i) => band(x, sand * (0.13 + i * 0.17), 14, i, c, h));
  band(x, sand, 12, 2, '#4a453c', h); band(x, sand + 46, 9, 5, '#2b2d2f', h);
}
function creature(x, genes, opts, cx, cy, k, e = extent(genes, opts)) { x.save(); x.translate(cx, cy); x.scale(k, k); x.translate(-e.cx, -e.cy); drawCreature(x, genes, opts); x.restore(); }
function plant(x, kind, px, py, k) { const s = itemSprite(PLANT_ART[kind], 1); x.drawImage(s, px - s.width * k / 2, py - s.height * k * 0.88, s.width * k, s.height * k); }
/** Break text to fit; returns lines, the last one trimmed if there is more than `max`. */
function wrap(x, text, width, max) {
  const lines = ['']; 
  for (const word of text.split(/\s+/).filter(Boolean)) {
    let w = word; const last = lines.length - 1, joined = lines[last] ? `${lines[last]} ${w}` : w;
    if (x.measureText(joined).width <= width) { lines[last] = joined; continue; }
    if (lines[last]) lines.push('');
    while (x.measureText(w).width > width) { let n = [...w].length; const chars = [...w]; while (n > 1 && x.measureText(chars.slice(0, n).join('')).width > width) n--; lines[lines.length - 1] = chars.slice(0, n).join(''); lines.push(''); w = chars.slice(n).join(''); }
    lines[lines.length - 1] = w;
  }
  if (lines.length > max) { lines.length = max; let t = lines[max - 1]; while (t && x.measureText(`${t}…`).width > width) t = t.slice(0, -1); lines[max - 1] = `${t}…`; }
  return lines;
}
function fit(x, text, width, size, weight, family) { do { x.font = `${weight} ${size}px ${family}`; size -= 2; } while (x.measureText(text).width > width && size > 24); }
function box(x, l, t, w, h, fill) { x.beginPath(); x.roundRect(l, t, w, h, 26); x.fillStyle = fill; x.fill(); }
function label(x, text, cx, y) {
  x.save(); x.translate(cx, y); x.font = `700 46px ${SIGN}`; const w = x.measureText(text).width + 56;
  x.fillStyle = 'rgba(6,19,23,.7)'; x.beginPath(); x.roundRect(-w / 2, -36, w, 72, 36); x.fill(); x.fillStyle = CITRUS; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 0, 2); x.restore();
}
const ready = () => Promise.all([`700 60px ${SIGN}`, `500 40px ${SIGN}`, `400 36px ${TYPE}`].map((f) => document.fonts.load(f))).catch(() => {});

/** One resident, or what's left of one. */
export async function portrait({ genes, hat, name, by, plaque, note, dead, view }) {
  await ready();
  const [c, x] = canvas(W, 1350);
  water(x, 1350, 660, view);
  plant(x, 'sargassum', 96, 740, 1.75); plant(x, 'fan', 975, 740, 1.5);
  if (dead) { const s = itemSprite(drawTombstone, 3); x.drawImage(s, 836 - s.width / 2, 742 - s.height * 0.88); }
  const look = { hat, blink: dead }, e = extent(genes, look), k = Math.min((dead ? 640 : 760) / e.w, 500 / e.h, 4.4);
  x.save(); x.translate(dead ? 440 : W / 2, 400); if (dead) { x.rotate(Math.PI); x.filter = 'grayscale(.9)'; } creature(x, genes, look, 0, 0, k, e); x.restore();
  label(x, dead ? 'In loving-ish memory' : 'The Reef', W / 2, 62);
  box(x, 60, 770, W - 120, 520, PANEL);
  x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = BONE;
  fit(x, name, W - 230, 96, 700, SIGN); x.fillText(name, 112, 868);
  fit(x, by, W - 230, 44, 500, SIGN); x.fillStyle = SOFT; x.fillText(by, 112, 922); x.fillStyle = BONE;
  let size = 62, lines; // short plaques get to shout
  do { size -= 3; x.font = `400 ${size}px ${TYPE}`; lines = wrap(x, plaque || 'No plaque. It seemed presumptuous.', W - 230, 9); } while (size > 35 && lines.length * size * 1.27 > 240);
  lines.slice(0, 5).forEach((line, i) => x.fillText(line, 112, 948 + size + i * size * 1.27));
  fit(x, note, W - 230, 42, 700, SIGN); x.fillStyle = SOFT; x.fillText(note, 112, 1248);
  return c;
}

/** Everybody who turned up, tallest at the back. */
export async function group({ creatures, title, note, view }) {
  await ready();
  const who = [...creatures].sort((a, b) => b.size - a.size), per = who.length <= 6 ? 3 : who.length <= 16 ? 4 : who.length <= 25 ? 5 : 6, rows = Math.max(1, Math.ceil(who.length / per));
  const cell = (W - 60) / per, step = cell * 0.82, H = Math.round(190 + rows * step + 330), [c, x] = canvas(W, H);
  water(x, H, H - 270, view);
  plant(x, 'mangrove', 80, H - 175, 1.4); plant(x, 'grass', 1000, H - 175, 1.4);
  for (let r = 0; r < rows; r++) {
    const row = who.slice(r * per, r * per + per);
    row.forEach((o, i) => {
      const look = { hat: o.hat, blink: (r * per + i) % 7 === 3 }, e = extent(o.genes, look), k = Math.min(cell * 0.94 / e.w, step * 0.94 / e.h, cell / 165) * (0.6 + 0.4 * Math.min(1, o.size));
      creature(x, o.genes, look, W / 2 + (i - (row.length - 1) / 2) * cell, 130 + r * step + step / 2, k, e);
    });
  }
  label(x, 'The Reef', W / 2, 62);
  box(x, 60, H - 210, W - 120, 160, PANEL); x.fillStyle = BONE; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  fit(x, title, W - 200, 60, 700, SIGN); x.fillText(title, W / 2, H - 132);
  fit(x, note, W - 200, 42, 500, SIGN); x.fillStyle = SOFT; x.fillText(note, W / 2, H - 78);
  return c;
}

/** The day's news. `wanted` is [heading, detail] while a group event needs people. */
export async function news({ lines, cast, date, wanted, note, view, title = 'Today at the reef' }) {
  await ready();
  const size = 40, step = size * 1.27, gap = 26, top = 560;
  const ruler = canvas(1, 1)[1]; ruler.font = `400 ${size}px ${TYPE}`;
  const items = lines.map((t) => wrap(ruler, t, W - 230, 4));
  const words = items.reduce((n, l) => n + l.length * step + gap, 0), call = wanted ? 176 : 0, H = Math.round(top + 170 + words + call + 110 + 50);
  const [c, x] = canvas(W, H);
  water(x, H, top - 60, view);
  cast.forEach((o, i) => {
    const look = { hat: o.hat, blink: o.dead }, e = extent(o.genes, look), wide = (W - 100) / cast.length, k = Math.min(wide * 0.92 / e.w, 330 / e.h, 3.4);
    x.save(); x.translate(W / 2 + (i - (cast.length - 1) / 2) * wide, 300 + (i % 2) * 40); if (o.dead) { x.rotate(Math.PI); x.filter = 'grayscale(.9)'; } creature(x, o.genes, look, 0, 0, k, e); x.restore();
  });
  label(x, 'The Reef', W / 2, 62);
  box(x, 60, top, W - 120, H - top - 50, PANEL);
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  x.fillStyle = BONE; fit(x, title, W - 230, 84, 700, SIGN); x.fillText(title, 112, top + 92);
  x.fillStyle = SOFT; x.font = `500 42px ${SIGN}`; x.fillText(date, 112, top + 142);
  let y = top + 170; x.fillStyle = BONE; x.font = `400 ${size}px ${TYPE}`;
  for (const l of items) { for (const t of l) { y += step; x.fillText(t, 112, y); } y += gap; }
  if (wanted) {
    box(x, 92, y + 12, W - 184, 142, CITRUS); x.fillStyle = PANEL;
    fit(x, wanted[0], W - 260, 58, 700, SIGN); x.fillText(wanted[0], 124, y + 74);
    fit(x, wanted[1], W - 260, 42, 500, SIGN); x.fillText(wanted[1], 124, y + 126);
  }
  fit(x, note, W - 230, 40, 500, SIGN); x.fillStyle = SOFT; x.fillText(note, 112, H - 92);
  return c;
}

export const toFile = (c, name) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(new File([b], `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'reef'}.png`, { type: 'image/png' })) : no(new Error('No picture'))), 'image/png'));
export const canShare = (file) => { try { return !!navigator.canShare?.({ files: [file] }); } catch { return false; } };
export function save(file) { const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
