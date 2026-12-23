import { api, readKey, inviteLink, signedIn, setToken, store } from './api.js';
import { createScene } from './scene.js';
import { sprite, wave, thumb, itemThumb, itemSprite, boxOf, INK, PLANT_ART, DECOR_ART, MISCHIEF_ART, drawEgg } from './art.js';
import { PARTS, COLORS, PLANTS, DECOR, EXTRA_DECOR, MISCHIEF, LIMITS, ageText, conditionOf, stageOf, dietOf, bodyOf, randomGenes } from './shared/parts.js';
import { suggestName, suggestPlaque } from './words.js';
import { LIGHT } from './light.js';
import { portrait, group, toFile, canShare, save } from './postcard.js';

const $ = (id) => document.getElementById(id);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const POLL_MS = 4 * 60000, IDLE_MS = 10 * 60000, STALE_MS = 60000, NEW_VISIT_MS = 20 * 60000;

let reef = null, gone = [], awayMs = 0, busy = false, placing = null;
let lastSync = 0, lastTouch = Date.now(), skew = 0;
const now = () => Date.now() + skew;

// Everything typed by a player goes through here as text, never as markup.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const playerName = (id) => (id === 'all' ? 'Everyone' : reef.players.find((p) => p.id === id)?.name ?? 'Nobody');
const mine = (c) => c.owner === reef.me.id;

const scene = createScene($('tank'), { onTap });
scene.setReduced(motion.matches);
const lights = (on) => { document.body.classList.toggle('dark', !on); if (on) scene.arrive(); else scene.dark(); };
motion.addEventListener('change', () => scene.setReduced(motion.matches));

// ---- Sheets ------------------------------------------------------------
const sheet = $('sheet');
let onClose = null;
function open(title, { body = [], foot, cls = '', locked = false, close, head } = {}) {
  const parts = [body].flat().filter(Boolean);
  const wasOpen = sheet.open; onClose?.(); onClose = close ?? null;
  toastBox.className = ''; $('glass').append(toastBox); // rescue it from the window about to be repainted
  sheet.style.transform = '';
  sheet.className = cls; sheet.dataset.locked = locked ? '1' : '';
  sheet.replaceChildren(
    h('div', { class: 'head' }, ...[head ?? h('h2', { class: 'tape', id: 'sheet-title' }, title)].flat().filter(Boolean), !locked && h('button', { class: 'close', type: 'button', 'aria-label': 'Close', onclick: () => sheet.close() }, '×') || ''),
    ...(parts.some((n) => n.classList?.contains('body')) ? parts : [h('div', { class: 'body' }, parts)]),
    ...(foot ? [h('div', { class: 'foot' }, foot)] : []),
  );
  if (!wasOpen) sheet.showModal();
  const first = sheet.querySelector('[data-focus]'); if (first) first.focus(); else { sheet.tabIndex = -1; sheet.focus({ preventScroll: true }); }
}
// Pull a sheet down by its heading to put it away, as every other phone app has taught us.
let pull = null;
sheet.addEventListener('pointerdown', (e) => { if (innerWidth < 820 && !sheet.dataset.locked && e.target.closest('.head') && !e.target.closest('button')) { pull = { y: e.clientY, d: 0, t: e.timeStamp }; sheet.setPointerCapture(e.pointerId); } });
sheet.addEventListener('pointermove', (e) => { if (pull) { pull.d = Math.max(0, e.clientY - pull.y); sheet.style.transform = `translateY(${pull.d}px)`; } });
for (const type of ['pointerup', 'pointercancel']) sheet.addEventListener(type, (e) => { const p = pull; pull = null; if (!p) return; sheet.style.transform = ''; if (type === 'pointerup' && (p.d > 110 || (p.d > 30 && p.d / (e.timeStamp - p.t) > 0.5))) sheet.close(); });
sheet.addEventListener('close', () => { const f = onClose; onClose = null; f?.(); });
sheet.addEventListener('cancel', (e) => { if (sheet.dataset.locked) e.preventDefault(); });
sheet.addEventListener('click', (e) => { if (e.target === sheet && !sheet.dataset.locked) sheet.close(); });

let toastTimer;
const toastBox = $('toast');
// `high` keeps it off the sand, for when something just landed there. Otherwise it stays out of the water.
function toast(text, bad, high) { const t = toastBox; if (sheet.open) sheet.append(t); else $('glass').append(t); t.textContent = text; t.className = `show${bad ? ' bad' : ''}${high ? ' high' : ''}`; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 5200); }
sheet.addEventListener('close', () => $('glass').append(toastBox));

// ---- State from the server --------------------------------------------
const INCIDENTS = new Set(['eaten', 'eatenFamily', 'betrayed', 'revenge', 'starved', 'sick', 'nerves', 'oldAge', 'missing', 'lost', 'glassBolt', 'stormHit', 'blownAway']);
function apply(next) {
  reef = next; skew = next.now - Date.now(); lastSync = Date.now();
  const last = Math.max(next.openedAt, next.graves[0]?.diedAt ?? 0, ...next.log.filter((e) => INCIDENTS.has(e.kind)).map((e) => e.t));
  next.sign = { days: Math.min(999, Math.floor((next.now - last) / 864e5)) };
  scene.setReef(next);
  $('hud').hidden = $('dock').hidden = false; document.body.classList.remove('closed');
  $('testing').hidden = !next.preview;
  $('pips').replaceChildren(...Array.from({ length: next.me.actionsPerDay }, (_, i) => h('i', { class: i < next.me.actionsLeft ? 'on' : '' })));
  $('left').textContent = next.me.actionsLeft ? `${next.me.actionsLeft} left` : 'Done';
  $('btn-me').setAttribute('aria-label', `${next.me.name}: ${plural(next.me.actionsLeft, 'action')} left today. Open your page.`);
  const spent = { breed: !next.me.breedsLeft || next.me.creatures >= next.me.maxCreatures, release: !next.me.releasesLeft || next.me.creatures >= next.me.maxCreatures, mischief: !next.me.mischiefLeft };
  for (const b of $('dock').children) b.classList.toggle('spent', !next.me.actionsLeft || !!spent[b.dataset.do]);
  paintBanner();
  $('tank').setAttribute('aria-label', `The reef: ${plural(next.creatures.filter((c) => c.status === 'alive').length, 'creature')} swimming. Open Residents for a list.`);
}
function trouble(err) {
  if (err.code === 'signed-out') { setToken(null); gate(); return; }
  if (err.code === 'no-key') { noKey(); return; }
  toast(err.message, true);
}
async function doName(id, name, plaque, button) {
  button.disabled = true;
  try { const r = await api.name(id, name, plaque); apply(r.reef); return r.outcome; } catch (err) { trouble(err); return null; } finally { button.disabled = false; }
}
async function doAct(type, extra, button) {
  if (busy) return null;
  busy = true; if (button) button.disabled = true;
  try { const r = await api.act(type, extra); apply(r.reef); return r.outcome; } catch (err) { trouble(err); return null; } finally { busy = false; if (button) button.disabled = false; }
}
const outOfActions = () => { if (reef.me.actionsLeft) return false; toast(`You’re done for today. More at midnight Eastern, in ${untilReset()}.`); return true; };
function untilReset() { const m = Math.max(1, Math.round((reef.me.resetAt - now()) / 60000)); return m < 60 ? plural(m, 'minute') : `${plural(Math.floor(m / 60), 'hour')}${m % 60 ? ` ${m % 60} min` : ''}`; }

// ---- Getting in --------------------------------------------------------
function backdrop() {
  if (reef) return;
  const creatures = Array.from({ length: 12 }, (_, i) => ({ id: `demo${i}`, status: 'alive', genes: randomGenes(), size: 0.6 + (i % 5) * 0.14, hunger: 20, health: 100, stress: 0, name: '' }));
  scene.setReef({ now: Date.now(), murk: 5, sign: { days: 0 }, creatures, graves: [], decor: [{ id: 'a', kind: 'gnome', x: 0.42, z: 0.7 }, { id: 'b', kind: 'castle', x: 0.6, z: 0.3 }], plants: ['kelp', 'anemone', 'grass', 'fan', 'bulbs'].map((kind, i) => ({ id: `p${i}`, kind, x: 0.33 + i * 0.09, z: (i * 0.37) % 1 })) });
}
const shutUp = () => { if (placing) stopPlacing(); $('hud').hidden = $('dock').hidden = $('event').hidden = $('testing').hidden = true; document.body.classList.add('closed'); };
const cover = () => (sheet.open ? Math.max(0, $('tank').getBoundingClientRect().bottom - (innerHeight - sheet.offsetHeight)) : 0); // how much of the tank the sheet hides
function noKey() {
  backdrop(); shutUp();
  open('Staff only', { cls: 'gate', locked: true, body: [h('p', { class: 'type' }, 'This reef is invite only. Open the full link you were sent, including the part after the #.'), h('p', { class: 'type' }, 'If you typed the address yourself: good memory, wrong door.')] }); scene.setCover(cover());
}
function gate(mode = 'new') {
  backdrop(); shutUp();
  const back = mode === 'back', kept = gate.kept ?? {};
  const name = h('input', { type: 'text', maxLength: LIMITS.playerName, autocomplete: 'nickname', autocapitalize: 'words', spellcheck: 'false', value: kept.name ?? '', required: true, 'data-focus': matchMedia('(min-width: 820px)').matches });
  const pin = h('input', { type: 'password', inputmode: 'numeric', maxLength: 8, autocomplete: back ? 'current-password' : 'new-password', required: true });
  const err = h('p', { class: 'error', role: 'alert' }), go = h('button', { class: 'go', type: 'submit', form: 'gate' }, back ? 'Go back in' : 'Get in');
  const seg = (m, text) => h('button', { type: 'button', 'aria-pressed': String(m === mode), onclick: () => { gate.kept = { name: name.value }; gate(m); } }, text);
  // A staff pass, still warm from the laminator. The photo is of whoever was nearest.
  const pass = h('div', { class: 'pass' }, h('span', { class: 'photo' }, gate.photo ??= thumb({ ...randomGenes(), eyes: 'wide' }, 76)), h('div', {}, h('h2', { id: 'sheet-title' }, 'Night staff'), h('p', {}, back ? 'Welcome back. Things have happened.' : 'A shared aquarium. You and your friends fill it, feed it and are lightly responsible for it.')));
  open('The Reef', {
    cls: 'gate badge', locked: true, foot: go, head: pass,
    body: h('form', { class: 'body', id: 'gate', novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); err.textContent = ''; go.disabled = true;
      try { const r = await api.enter(name.value, pin.value, mode); setToken(r.token); gate.kept = null; reef = null; sheet.dataset.locked = ''; await enter(r.isNew); } catch (x) { if (x.code === 'no-key') noKey(); else err.textContent = x.message; } finally { go.disabled = false; }
    } },
    h('div', { class: 'seg' }, seg('new', 'I’m new here'), seg('back', 'I’ve been here')),
    h('div', { class: 'two-up' }, h('label', { class: 'field' }, 'Name', name), h('label', { class: 'field' }, back ? 'Your PIN' : 'Pick a PIN', pin)),
    !back && h('p', { class: 'small' }, 'Four to eight digits. Name plus PIN gets you back in from another phone. Don’t reuse your bank PIN for a fish game.'), err),
  });
  scene.setCover(cover());
}
async function enter(isNew = false) {
  try {
    if (!reef) lights(false);
    const v = await api.visit(), arriving = !reef; gone = v.gone; awayMs = v.awayMs; scene.setCover(0); apply(v.reef);
    const fresh = String(v.visitId) !== store.get('reef.shown'); // once per absence, not once per reload
    store.set('reef.shown', String(v.visitId));
    if (isNew) { lights(true); return welcome(); }
    if (gone.length && fresh) { lights(false); return whileGone(); } // the lights come up once you've read the report
    if (arriving) lights(true);
    if (fresh && newborn()) return nameBaby(newborn());
    if (sheet.open) sheet.close();
  } catch (err) { lights(true); if (!reef) { backdrop(); if (!['signed-out', 'no-key'].includes(err.code)) return offline(err); } trouble(err); }
}
const offline = (err) => open('Glass fogged up', { cls: 'gate', locked: true, body: h('p', { class: 'type' }, err.message), foot: h('button', { class: 'go', type: 'button', onclick: () => { sheet.dataset.locked = ''; enter(); } }, 'Try again') });
function welcome() {
  open('Orientation', { body: [
    h('p', { class: 'type' }, `Hello, ${reef.me.name}. You get ${reef.me.actionsPerDay} actions a day. Release something, feed everyone, plant, decorate, or be a small problem.`),
    h('p', { class: 'type' }, 'The reef carries on without you. Creatures get hungry, wander off and eat each other whether or not anyone is looking. Drag to look around, tap a creature to read its plaque.'),
    h('p', { class: 'type' }, 'Today only, you may release two.')],
  foot: h('button', { class: 'go', type: 'button', 'data-focus': true, onclick: () => maker() }, 'Make a creature') });
}

// ---- Log ---------------------------------------------------------------
const WEIGHT = { betrayed: 11, revenge: 11, vow: 8, grief: 7, record: 8, friends: 6, grudge: 5, forgave: 4, spat: 3, grudgeOver: 5, eaten: 10, eatenFamily: 10, starved: 9, sick: 9, nerves: 9, oldAge: 9, lost: 9, glassBolt: 8, backfire: 8, missing: 7, returned: 7, release: 7, joined: 6, glass: 6, lunch: 6, rumour: 6, hat: 6, feedNobody: 5, floor: 5, feed: 4, decor: 4, decorSwap: 4, plant: 3, elder: 3, grown: 2, plantGone: 2, born: 9, bornOdd: 9, bornTwins: 9, breedFail: 7, breedOff: 6, introduced: 6, christened: 4, stormStarts: 7, stormHit: 9, stormHeld: 9, stormMissed: 7, blownAway: 9, washedUp: 5, bloomStarts: 7, bloomCleared: 8, bloomFaded: 6, eggStarts: 7, eggCold: 8, hatchSit: 10, hatchSing: 10, hatchShake: 10, stormHelp: 3, bloomHelp: 3, helpSit: 4, helpSing: 4, helpShake: 4 };
const clockText = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(' AM', 'a').replace(' PM', 'p');
function dayText(t) { const d = new Date(t).toDateString(); return d === new Date(now()).toDateString() ? 'Today' : d === new Date(now() - 864e5).toDateString() ? 'Yesterday' : new Date(t).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }); }
// The big moments get a rubber stamp. The keeper found it in a drawer.
const STAMP = { eaten: 'Eaten', eatenFamily: 'Eaten', betrayed: 'Betrayed', revenge: 'Revenge', starved: 'Starved', sick: 'Deceased', nerves: 'Deceased', oldAge: 'Expired', lost: 'Lost', missing: 'Missing', glassBolt: 'Missing', blownAway: 'Missing', returned: 'Returned', born: 'New', bornOdd: 'New', bornTwins: 'New', hatchSit: 'Hatched', hatchSing: 'Hatched', hatchShake: 'Hatched', record: 'Record', vow: 'Noted' };
const GOOD = new Set(['New', 'Hatched', 'Returned', 'Record']);
const stamp = (e) => STAMP[e.kind] && h('em', { class: `stamp${GOOD.has(STAMP[e.kind]) ? ' good' : ''}` }, STAMP[e.kind]);
function logList(entries) {
  const out = []; let day = null, list;
  for (const e of [...entries].reverse()) { const d = dayText(e.t); if (d !== day) { day = d; out.push(h('h3', { class: 'day' }, d), list = h('ul', { class: 'log' })); } list.append(h('li', {}, h('time', {}, clockText(e.t)), h('span', {}, e.text, stamp(e)))); }
  return out;
}
const showLog = () => open('Keeper’s log', { cls: 'ledger', body: reef.log.length ? logList(reef.log) : h('p', { class: 'type' }, 'Nothing yet. Enjoy it.') });
// A resident behind glass. The water says how it's doing.
const mini = (c, px, dead) => h('span', { class: `mini${dead ? ' grave' : ` ${conditionOf(c).mood}`}` }, thumb(c.genes, px, { hat: c.hat }));
function whoArt(e) {
  for (const id of e.who ?? []) { const g = reef.graves.find((x) => x.id === id); if (g) return mini(g, 60, true); const c = reef.creatures.find((x) => x.id === id); if (c) return mini(c, 60); }
  return null;
}
function whileGone() {
  const n = (...k) => gone.filter((e) => k.includes(e.kind)).length;
  const deaths = n('eaten', 'eatenFamily', 'betrayed', 'revenge', 'starved', 'sick', 'nerves', 'oldAge', 'lost');
  const facts = [[n('release'), 'arrival', 'arrivals'], [n('born', 'bornOdd', 'bornTwins', 'hatchSit', 'hatchSing', 'hatchShake'), 'birth', 'births'], [deaths, 'funeral', 'funerals'], [n('missing', 'glassBolt'), 'disappearance', 'disappearances'], [n('glass', 'lunch', 'rumour', 'hat', 'backfire', 'glassBolt'), 'unkind act', 'unkind acts']].filter(([x]) => x);
  const top = [...gone].sort((a, b) => (WEIGHT[b.kind] ?? 1) - (WEIGHT[a.kind] ?? 1) || b.seq - a.seq).slice(0, 7).sort((a, b) => a.seq - b.seq);
  const rest = gone.filter((e) => !top.includes(e)), more = h('div');
  const hrs = Math.round(awayMs / 36e5), away = hrs < 1 ? 'Less than an hour' : hrs < 36 ? plural(hrs, 'hour') : plural(Math.round(hrs / 24), 'day');
  open('While you were gone', {
    cls: 'ledger report', close: () => lights(true),
    body: [h('p', { class: 'type' }, `${away}.${facts.length ? '' : ' Nothing died. Suspicious.'}`),
      facts.length > 0 && h('ul', { class: 'tally' }, facts.map(([x, a, b]) => h('li', { class: b === 'funerals' ? 'bad' : '' }, h('b', {}, `${x}`), x === 1 ? a : b))),
      h('ul', { class: 'log big' }, top.map((e, i) => { const art = whoArt(e), li = h('li', { class: art ? '' : 'wide' }, art, h('span', {}, e.text, stamp(e))); li.style.animationDelay = `${0.15 + i * 0.09}s`; if (li.querySelector('.stamp')) li.querySelector('.stamp').style.animationDelay = `${0.4 + i * 0.09}s`; return li; })),
      rest.length > 0 && h('button', { class: 'link', type: 'button', onclick: (e) => { e.target.remove(); more.append(...logList(rest)); } }, `And ${plural(rest.length, 'lesser event')}`), more],
    foot: h('button', { class: 'go', type: 'button', 'data-focus': true, onclick: () => (newborn() ? nameBaby(newborn()) : sheet.close()) }, newborn() ? 'Meet your baby' : deaths ? 'View the survivors' : 'Lights on'),
  });
}

// ---- Residents and plaques --------------------------------------------
const RANK = { missing: 0, dire: 1, poor: 2, hungry: 3, ok: 4, good: 5 };
function residents(tab = 'here') {
  const seg = h('div', { class: 'seg' }, [['here', `Residents (${reef.creatures.length})`], ['former', `Former (${reef.graves.length})`], ['records', 'Records']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === tab), onclick: () => residents(k) }, t)));
  const item = (art, name, sub, onclick) => h('li', {}, h('button', { type: 'button', onclick }, art, h('span', {}, h('b', {}, name), sub)));
  if (tab === 'records') return open('Reef records', { body: [seg, recordBook()] });
  const list = tab === 'here'
    ? [...reef.creatures].sort((a, b) => RANK[conditionOf(a).mood] - RANK[conditionOf(b).mood]).map((c) => item(mini(c, 72), c.name, `${mine(c) ? 'Yours' : playerName(c.owner)}. ${conditionOf(c).text}`, () => card(c.id)))
    : reef.graves.map((g) => item(mini(g, 72, true), g.name, `${g.cause}. ${ageText(g.bornAt, g.diedAt)}.`, () => epitaph(g)));
  open(tab === 'here' ? 'Residents' : 'Former residents', { body: [seg, list.length ? h('ul', { class: 'people' }, list) : h('p', { class: 'type' }, tab === 'here' ? 'Nobody lives here. It’s very clean.' : 'No deaths yet. Give it time.')],
    foot: tab === 'here' && reef.creatures.some((c) => c.status === 'alive') ? h('button', { class: 'go', type: 'button', onclick: groupPhoto }, 'Take a group photo') : null });
}
const RECORD = { oldest: ['Oldest', (v) => ageText(0, v)], biggest: ['Largest', (v) => `${Math.round(v * 100)}% of a normal adult`], hungriest: ['Most neighbors eaten', (v) => `${v}`], family: ['Most children', (v) => `${v}`], wanderer: ['Longest absence', (v) => `${plural(Math.round(v / 36e5), 'hour')}, unexplained`] };
function recordBook() {
  if (!reef.records.length) return h('p', { class: 'type' }, 'No records yet. Nobody here has done anything for long enough.');
  return h('ul', { class: 'people' }, Object.entries(RECORD).map(([key, [label, say]]) => {
    const r = reef.records.find((x) => x.key === key);
    if (!r) return h('li', {}, h('div', { class: 'vacant' }, h('b', {}, label), 'Vacant. Standards were not met.'));
    const g = reef.graves.find((x) => x.id === r.id);
    return h('li', {}, h('button', { type: 'button', disabled: !r.here && !g, onclick: () => (r.here ? card(r.id) : epitaph(g)) }, h('span', { class: `mini good${r.here ? '' : ' grave'}` }, thumb(r.genes, 72)), h('span', {}, h('b', {}, `${label}: ${say(r.value)}`), `${r.text}${r.here ? '' : ', formerly'}`)));
  }));
}

// ---- Postcards ---------------------------------------------------------
async function postcard(title, making, back) {
  try {
    const picture = await making, file = await toFile(picture, `the-reef-${title}`), shares = canShare(file) && matchMedia('(pointer: coarse)').matches;
    picture.setAttribute('role', 'img'); picture.setAttribute('aria-label', `Postcard of ${title}`);
    const send = async () => { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') { save(file); toast('Saved as a picture instead.'); } } };
    open('Postcard', { cls: 'postcard', close: back, body: [picture, h('p', { class: 'small' }, 'Just a picture. The invite link isn’t in it.')], foot: h('div', { class: 'row' }, shares && h('button', { class: 'go', type: 'button', onclick: send }, 'Send it'), h('button', { class: shares ? 'plain' : 'go', type: 'button', onclick: () => { save(file); toast('Saved. Do with it what you will.'); } }, 'Save picture')) });
  } catch { toast('The photographer has let us down. Try again.', true); }
}
function groupPhoto() {
  const here = reef.creatures.filter((c) => c.status === 'alive'), away = reef.creatures.length - here.length;
  const when = new Date(now()).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
  postcard('the group', group({ creatures: here, title: `${plural(here.length, 'resident')}, ${when}`, note: `${away ? `${away} missing. ` : ''}${reef.totals.eaten ? `${plural(reef.totals.eaten, 'former resident')} present inside others.` : 'Nobody has been eaten yet.'}` }));
}
function bar(value, label) { const fill = h('i', { class: value < 40 ? 'low' : '' }); fill.style.width = `${value}%`; return h('div', { class: 'bar', role: 'meter', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(value) }, fill); }
const meter = (label, value) => h('div', {}, label, bar(value, label));
const DIET = { grazer: 'Grazer. Mostly harmless.', omnivore: 'Omnivore. Eats neighbors when desperate.', hunter: 'Hunter. Sees neighbors as lunch.' };
const facts = (...rows) => h('dl', { class: 'facts' }, rows.filter(Boolean).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
const plaqueHead = (name, by) => h('div', {}, h('h2', { id: 'sheet-title' }, name), h('p', { class: 'by' }, by));
// Everything you can do to a resident, one row, same size, no surprises about where it went.
const deeds = (...list) => { const real = list.filter(Boolean); return real.length ? h('div', { class: 'deeds' }, real.map(([label, onclick]) => h('button', { class: 'plain', type: 'button', onclick }, label))) : null; };
function card(id) {
  const c = reef.creatures.find((x) => x.id === id); if (!c) return;
  const partner = c.seeing && reef.creatures.find((x) => x.id === c.seeing);
  const pal = reef.creatures.find((x) => x.id === c.friend), held = reef.records.filter((r) => r.id === c.id);
  const by = `${stageOf(c, now())[0].toUpperCase()}${stageOf(c, now()).slice(1)} ${bodyOf(c.genes).noun}, ${c.owner === 'all' ? 'raised by everyone' : `${c.parents ? 'kept' : 'made'} by `}`;
  const can = c.status === 'alive' && reef.me.actionsLeft && reef.me.mischiefLeft;
  const next = (d) => { const i = reef.creatures.indexOf(c), n = reef.creatures.length; card(reef.creatures[(i + d + n) % n].id); sheet.querySelector(d < 0 ? '.prev' : '.next')?.focus({ preventScroll: true }); };
  const { mood, text } = conditionOf(c);
  open(c.name, {
    cls: 'plaque see-through', close: () => scene.focus(null),
    head: [plaqueHead(c.name, `${by}${c.owner === 'all' ? '' : mine(c) ? 'you' : playerName(c.owner)}`), reef.creatures.length > 1 && h('div', { class: 'stroll' }, h('button', { class: 'prev', type: 'button', 'aria-label': 'Previous resident', onclick: () => next(-1) }), h('button', { class: 'next', type: 'button', 'aria-label': 'Next resident', onclick: () => next(1) }))],
    body: [c.plaque && h('blockquote', {}, c.plaque),
      h('p', { class: `state ${mood}` }, text),
      c.status === 'alive' && h('div', { class: 'meters' }, meter('Fed', 100 - c.hunger), meter('Health', c.health), meter('Calm', 100 - c.stress)),
      deeds(mine(c) && c.unnamed && ['Name it properly', () => nameBaby(c)],
        mine(c) && !c.noBreed && reef.me.breedsLeft > 0 && reef.me.actionsLeft > 0 && ['Set it up', () => breed(c.id)],
        can && ['Be unkind', () => mischief(c.id)],
        c.status === 'alive' && ['Postcard', () => postcard(c.name, portrait({ genes: c.genes, hat: c.hat, name: c.name, by: `${by}${c.owner === 'all' ? '' : playerName(c.owner)}`, plaque: c.plaque, note: text }))]),
      facts(['Age', ageText(c.bornAt, now())], c.parents && ['Parents', c.parents.join(' and ')], partner && ['Seeing', partner.name], pal && ['Friend', pal.name], c.grudge && ['Hates', `${c.grudge.name}${c.grudge.over ? `, who ate ${c.grudge.over}` : ''}`], held.length > 0 && ['Holds', `Reef record: ${held.map((r) => RECORD[r.key][0].toLowerCase()).join(', ')}`], ['Diet', DIET[dietOf(c.genes)]], c.shunned && ['Status', 'Shunned. Eats last.'], c.hat && ['Wearing', 'A hat. Not by choice.'], c.meals.length && ['Has eaten', c.meals.join(', ')])],
  });
  if (c.status === 'alive') scene.focus(id, cover());
}
function epitaph(g) {
  open(g.name, { cls: 'plaque late', head: plaqueHead(g.name, `Former ${g.noun}, made by ${g.owner === reef.me.id ? 'you' : g.maker}`), body: [h('div', { class: 'shrine' }, h('span', { class: 'grave' }, thumb(g.genes, 170)), h('em', { class: 'stamp' }, 'Former')), g.plaque && h('blockquote', {}, g.plaque), facts(['Cause', g.cause], ['Reached', ageText(g.bornAt, g.diedAt)], g.meals.length && ['Had eaten', g.meals.join(', ')]),
    deeds(['Postcard', () => postcard(g.name, portrait({ genes: g.genes, name: g.name, by: `Former ${g.noun}, made by ${g.maker}`, plaque: g.plaque, note: `${g.cause}. ${ageText(g.bornAt, g.diedAt)}.`, dead: true }))])] });
}
function onTap(hit) {
  if (!reef?.me) return;
  if (hit.creature) card(hit.creature); else if (hit.event) eventSheet(); else if (hit.grave) epitaph(hit.grave); else if (hit.sign) showLog();
  else if (hit.item) { const kind = [...PLANTS, ...DECOR, ...EXTRA_DECOR].find((k) => k.id === hit.item.kind); toast(`${kind.label}${hit.item.owner === 'all' ? '' : `, from ${hit.item.owner === reef.me.id ? 'you' : playerName(hit.item.owner)}`}. ${kind.blurb}`, false, true); }
}

// ---- Actions -----------------------------------------------------------
function feed() {
  const here = reef.creatures.filter((c) => c.status === 'alive'), hungry = here.filter((c) => c.hunger >= 60).length, peckish = here.filter((c) => c.hunger >= 15).length;
  const go = h('button', { class: 'go', type: 'button', 'data-focus': true, onclick: async () => { const r = await doAct('feed', {}, go); if (r) { sheet.close(); scene.feed(r.fed); toast(r.message); } } }, 'Throw it in');
  const queue = here.filter((c) => c.hunger >= 15).sort((a, b) => !!a.shunned - !!b.shunned || b.hunger - a.hunger).slice(0, 12);
  open('Feeding time', { body: [
    h('p', { class: 'type' }, !here.length ? 'There is nobody to feed. You can still throw food into an empty tank. People will talk.' : hungry ? `${plural(hungry, 'resident is', 'residents are')} properly hungry. ${plural(peckish, 'would', 'would')} eat if asked.` : peckish ? `Nobody is starving. ${peckish} would eat anyway.` : 'Nobody is hungry. Food would just rot, but it’s your call.'),
    queue.length > 0 && h('ul', { class: 'queue', 'aria-label': 'In line for this scoop' }, queue.map((c) => h('li', {}, mini(c, 64), h('b', {}, c.name), bar(100 - c.hunger, `${c.name}, fed`)))),
    h('p', { class: 'small' }, 'One scoop feeds twelve, hungriest first. Leftovers cloud the water.')], foot: go });
}
function picker(type, title, kinds, art, note) {
  open(title, { body: [h('p', { class: 'small' }, note), h('div', { class: 'grid' }, kinds.map((k) => h('button', { class: 'opt', type: 'button', onclick: () => { sheet.close(); startPlacing({ type, kind: k.id, label: k.label, art: art[k.id] }); } }, itemThumb(art[k.id], 84), k.label, h('small', {}, k.blurb))))] });
}
// It hovers where it'll go. Drag it about, then commit.
function startPlacing(p) { placing = p; $('placing').hidden = false; $('placing').children[0].textContent = `Slide the ${p.label.toLowerCase()} into place`; toastBox.className = ''; scene.ghost(p); $('placing').children[2].focus({ preventScroll: true }); }
function stopPlacing() { placing = null; $('placing').hidden = true; scene.ghost(null); }
$('placing').children[1].addEventListener('click', stopPlacing);
$('placing').children[2].addEventListener('click', async (e) => { const p = placing; if (!p) return; const r = await doAct(p.type, { kind: p.kind, x: scene.ghostX() }, e.target); if (r) { stopPlacing(); toast(r.message, false, true); } });
$('tank').addEventListener('keydown', (e) => { if (placing && e.key === 'Enter') $('placing').children[2].click(); });
addEventListener('keydown', (e) => { if (placing && e.key === 'Escape') stopPlacing(); });

const tile = (c, off, sub, on, onclick) => h('button', { class: 'opt', type: 'button', disabled: !!off, 'aria-pressed': String(on), onclick }, mini(c, 92), c.name, h('small', {}, sub));
function mischief(targetId) {
  if (outOfActions()) return;
  if (!reef.me.mischiefLeft) return toast('One act of mischief a day. Pace yourself.');
  let kind = null, target = targetId ?? null;
  const go = h('button', { class: 'go', type: 'button', onclick: async () => { const r = await doAct('mischief', { kind, target }, go); if (r) { sheet.close(); scene.jolt(r.target); toast(r.message); } } });
  const host = h('div', { class: 'body' });
  const paint = () => {
    const harm = MISCHIEF.find((m) => m.id === kind)?.harmful;
    const why = (c) => (c.status !== 'alive' ? 'Missing' : harm && c.offLimits === 'new' ? 'Too new. Give it a day.' : harm && c.offLimits ? 'Had enough for one day.' : null);
    const t = reef.creatures.find((c) => c.id === target); if (t && why(t)) target = null;
    const y = host.scrollTop;
    host.replaceChildren(
      h('p', { class: 'small' }, 'One a day. The log will name you. It sometimes backfires onto one of your own.'),
      h('div', { class: 'grid two' }, MISCHIEF.map((m) => h('button', { class: 'opt', type: 'button', 'aria-pressed': String(m.id === kind), onclick: () => { kind = m.id; paint(); } }, itemThumb(MISCHIEF_ART[m.id], 62), h('span', {}, m.label, h('small', {}, m.blurb))))),
      h('h3', { class: 'day' }, 'Who deserves it?'),
      reef.creatures.length ? h('div', { class: 'grid faces' }, reef.creatures.map((c) => tile(c, why(c), why(c) ?? (mine(c) ? 'Yours. Interesting.' : playerName(c.owner)), c.id === target, () => { target = c.id; paint(); }))) : h('p', { class: 'type' }, 'Nobody to bother yet.'));
    host.scrollTop = y;
    go.disabled = !kind || !target;
    go.textContent = !kind ? 'Pick a crime' : !target ? 'Pick a victim' : 'Do it';
  };
  paint(); open('Mischief', { body: [host], foot: go });
}

// ---- Breeding ----------------------------------------------------------
const NO_BREED = { missing: 'Missing', taken: 'Seeing someone', young: 'Too young', resting: 'Needs a few days', hungry: 'Too hungry to think about it', unwell: 'Not feeling up to it' };
function breed(firstId) {
  if (outOfActions()) return;
  if (!reef.me.breedsLeft) return toast('One introduction a day. You’re a keeper, not an app.');
  if (reef.me.creatures >= reef.me.maxCreatures) return toast(`You have all ${reef.me.maxCreatures} you’re allowed. No room for a baby.`);
  const chosen = firstId ? [firstId] : [], host = h('div', { class: 'body' });
  const go = h('button', { class: 'go', type: 'button', onclick: async () => { const r = await doAct('breed', { a: chosen[0], b: chosen[1] }, go); if (r) { sheet.close(); scene.toRock(r.pair[0]); toast(r.message); } } });
  const paint = () => {
    const y = host.scrollTop, get = (id) => reef.creatures.find((c) => c.id === id), needMine = chosen.length === 1 && !mine(get(chosen[0]));
    const why = (c) => (c.noBreed ? NO_BREED[c.noBreed] : needMine && !mine(c) && !chosen.includes(c.id) ? 'One of them has to be yours' : null);
    const slot = (id) => { const c = id && get(id); return c ? h('div', {}, thumb(c.genes, 104, { hat: c.hat }), c.name) : h('div', { class: 'empty' }, '?'); };
    const sorted = [...reef.creatures].sort((a, b) => !!a.noBreed - !!b.noBreed || mine(b) - mine(a));
    host.replaceChildren(
      h('p', { class: 'small' }, 'Pick two adults, at least one of them yours. A day or so later there may be a baby. It will be yours to keep and name.'),
      h('div', { class: 'pair pick' }, slot(chosen[0]), h('span', { 'aria-hidden': 'true' }, '♥'), slot(chosen[1])),
      ...(sorted.some((c) => mine(c) && !c.noBreed) ? [] : [h('p', { class: 'type' }, 'None of yours are ready. They need to be grown, fed and reasonably calm. Aim for two of three.')]),
      h('div', { class: 'grid faces' }, sorted.map((c) => tile(c, why(c), why(c) ?? (mine(c) ? 'Yours' : playerName(c.owner)), chosen.includes(c.id), () => { const i = chosen.indexOf(c.id); if (i >= 0) chosen.splice(i, 1); else { if (chosen.length === 2) chosen.pop(); chosen.push(c.id); } paint(); }))));
    host.scrollTop = y; go.disabled = chosen.length < 2; go.textContent = chosen.length < 2 ? (chosen.length ? 'And who else?' : 'Pick two') : 'Leave them to it';
  };
  paint(); open('Introductions', { body: [host], foot: go });
}
const newborn = () => reef.creatures.find((c) => mine(c) && c.unnamed);
function nameBaby(c) {
  const go = h('button', { class: 'go', type: 'button', onclick: async () => { const r = await doName(c.id, name.value, plaque.value, go); if (r) { sheet.close(); toast(r.message); if (newborn()) nameBaby(newborn()); } } }, 'Make it official');
  const count = h('span', { class: 'count' }), sync = () => { count.textContent = `${[...plaque.value].length} of ${LIMITS.plaque}`; go.disabled = !name.value.trim(); };
  const name = h('input', { type: 'text', maxLength: LIMITS.creatureName, value: c.name, autocomplete: 'off', oninput: () => sync() }), plaque = h('textarea', { rows: 3, maxLength: LIMITS.plaque, oninput: () => sync() });
  sync();
  open('It’s a something', { cls: 'naming', close: () => scene.focus(null), foot: go, body: [
    h('div', { class: 'pair one' }, thumb(c.genes, 200)),
    h('p', { class: 'type' }, `${c.parents.join(' and ')} made this. ${DIET[dietOf(c.genes)]}`),
    h('div', { class: 'plate' }, h('label', { class: 'field' }, 'Name', name), h('label', { class: 'field' }, 'Plaque', plaque, count)),
    h('div', { class: 'deeds' }, h('button', { class: 'plain', type: 'button', onclick: () => { name.value = suggestName(); sync(); } }, 'Name it for me'), h('button', { class: 'plain', type: 'button', onclick: () => { plaque.value = suggestPlaque(c.genes, bodyOf(c.genes).noun); sync(); } }, 'Write the plaque'))] });
  scene.focus(c.id, cover());
}

// ---- Group events ------------------------------------------------------
const spell = (ms) => { const hrs = Math.max(1, Math.round(ms / 36e5)); return hrs < 48 ? plural(hrs, 'hour') : plural(Math.round(hrs / 24), 'day'); };
const EVENT = {
  storm: { title: 'Storm coming', left: (t) => `Hits in ${t}`, text: 'Weather, somehow. When it hits, loose plants and decorations go, and possibly a few residents. The more you tie down as a group, the less you lose.', unit: 'tied down', buttons: [['', 'Tie something down']], full: 'Everything is tied down. Now you wait, smugly.' },
  bloom: { title: 'Algae bloom', left: (t) => `${t} left`, text: 'The water is going green and thick. Grazers love it. Everyone else will start to feel it. Scrub it off together before it settles in.', unit: 'patches scrubbed', buttons: [['', 'Scrub']] },
  egg: { title: 'A mystery egg', left: (t) => `Goes cold in ${t}`, text: 'Nobody laid it. It needs looking after, by several of you, before it goes cold. How it’s treated decides what comes out.', unit: 'turns taken', buttons: [['sit', 'Sit on it'], ['sing', 'Sing to it'], ['shake', 'Shake it']] },
};
// One box per turn needed, so "how much is left" is something you can see.
const steps = (e) => Array.from({ length: e.need }, (_, i) => h('i', { class: i < e.done ? 'on' : '' }));
function paintBanner() {
  const e = reef?.event, b = $('event'); b.hidden = !e || !reef.me; if (b.hidden) return;
  const k = EVENT[e.kind], left = k.left(spell(e.endsAt - now())); b.dataset.kind = e.kind; b.children[0].textContent = k.title; b.children[1].textContent = left; b.children[2].replaceChildren(...steps(e));
  b.setAttribute('aria-label', `${k.title}. ${e.done} of ${e.need} ${k.unit}. ${left}. Open to help.`);
}
function eventSheet() {
  const e = reef.event; if (!e) return;
  const k = EVENT[e.kind], full = e.done >= e.need, stop = full ? k.full : !reef.me.actionsLeft ? `You’re out of actions. More in ${untilReset()}.` : !reef.me.helpsLeft ? 'You’ve helped enough today. Leave some for the others.' : null;
  const buttons = k.buttons.map(([choice, label]) => { const b = h('button', { class: 'go', type: 'button', disabled: !!stop, onclick: async () => {
    const r = await doAct('help', { event: e.id, choice }, b); if (!r) return;
    sheet.close(); if (r.creature) scene.release(r.creature); // step back and look at what you did
    toast(r.message, false, e.kind !== 'bloom' && !r.creature);
  } }, label); return b; });
  if (e.kind === 'egg') scene.lookAt(e.x);
  open(k.title, { cls: `see-through event ${e.kind}`, foot: buttons, body: [
    e.kind === 'egg' && h('div', { class: 'pair' }, h('div'), itemThumb((c) => drawEgg(c, e.done / e.need), 104), h('div')),
    h('p', { class: 'type' }, k.text), h('div', { class: 'steps', role: 'progressbar', 'aria-label': k.unit, 'aria-valuemin': '0', 'aria-valuemax': String(e.need), 'aria-valuenow': String(e.done) }, steps(e)),
    facts(['So far', `${e.done} of ${e.need} ${k.unit}`], ['Time', k.left(spell(e.endsAt - now()))], ['Helpers', e.helpers.length ? e.helpers.map((x) => `${playerName(x.id)}${x.n > 1 ? ` ×${x.n}` : ''}`).join(', ') : 'Nobody yet. It’s been noted.']),
    h('p', { class: 'small' }, stop ?? 'Each turn uses one of your daily actions. Two turns a day at most.')] });
}
$('event').addEventListener('click', eventSheet);

// ---- Creature maker ----------------------------------------------------
// Seven, so they all fit across a phone and nobody misses the good ones.
const TABS = [['body', 'Body'], ['mouth', 'Mouth'], ['eyes', 'Eyes'], ['tail', 'Tail'], ['topper', 'Top'], ['sides', 'Sides'], ['skin', 'Skin']];
const APPETITE = { grazer: 'Grazer', omnivore: 'Omnivore', hunter: 'Hunter' };
/** The little viewing tank behind the creature being made. */
function booth(w, ht, dpr) {
  const L = LIGHT[scene.stats().light], c = h('canvas', { width: w, height: ht }), x = c.getContext('2d'), wave = (y, amp, seed, col) => { x.beginPath(); x.moveTo(0, ht); for (let i = 0; i <= 40; i++) x.lineTo(i / 40 * w, y * ht + Math.sin(i / 5 + seed * 2) * amp * dpr); x.lineTo(w, ht); x.fillStyle = col; x.fill(); };
  x.fillStyle = L.bands[1]; x.fillRect(0, 0, w, ht); wave(0.2, 5, 1, L.bands[2]); wave(0.47, 6, 2, L.bands[3]); wave(0.72, 5, 3, L.bands[4]);
  x.fillStyle = `rgba(${L.beam},.13)`; for (const a of [0.2, 0.62]) { x.beginPath(); x.moveTo(a * w, 0); x.lineTo((a + 0.16) * w, 0); x.lineTo((a + 0.02) * w, ht); x.lineTo((a - 0.26) * w, ht); x.fill(); }
  wave(0.86, 3, 4, L.sand[0]); wave(0.94, 2, 5, L.sand[1]);
  for (const [kind, a, z] of [['fern', 0.07, 0.62], ['bulbs', 0.94, 0.6]]) { const art = itemSprite(PLANT_ART[kind], ht / 230 * z); x.globalAlpha = 0.85; x.drawImage(art, a * w - art.width / 2, ht * 0.95 - art.height * 0.94); } x.globalAlpha = 1;
  return c;
}
function maker() {
  if (outOfActions()) return;
  if (reef.me.creatures >= reef.me.maxCreatures) return toast(`You have ${reef.me.creatures} in there already. Wait for an opening. There will be one.`);
  if (!reef.me.releasesLeft) return toast('No more new creatures today. Come back after midnight Eastern.');
  let draft; try { draft = JSON.parse(store.get('reef.draft')); } catch { /* fresh start */ }
  if (!draft?.genes || !PARTS.body.some((b) => b.id === draft.genes.body)) draft = { genes: randomGenes(), name: '', plaque: '' };
  let tab = 'body', ink = 'c1', naming = false, raf = 0, img = null, back = null, drawn = '', boing = -1e4;
  const g = draft.genes, save = () => store.set('reef.draft', JSON.stringify(draft));
  const canvas = h('canvas', { role: 'img', 'aria-label': 'Your creature so far' }), diet = h('span', { class: 'diet' }), stage = h('div', { class: 'stage' }, canvas, diet, h('button', { class: 'chip', type: 'button', onclick: () => { Object.assign(g, randomGenes()); changed(); paint(); } }, 'Surprise me'));
  const tabs = h('div', { class: 'tabs', role: 'tablist' }), body = h('div', { class: 'body' }), foot = h('div', { class: 'foot' });
  const still = () => motion.matches;
  function frame(ms) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, ht = canvas.clientHeight;
    if (w && ht) {
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(ht * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(ht * dpr); drawn = ''; back = booth(canvas.width, canvas.height, dpr); }
      const scale = Math.min(canvas.height / 205, canvas.width / boxOf(g).w), key = JSON.stringify(g) + scale;
      if (key !== drawn) { img = sprite(g, scale); drawn = key; }
      const x = canvas.getContext('2d'), t = still() ? 0 : ms / 1000, move = bodyOf(g).move;
      x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(back, 0, 0); const j = still() ? 1 : Math.min(1, (ms - boing) / 420), spring = Math.sin(j * Math.PI * 3) * (1 - j) * 0.13;
      x.fillStyle = 'rgba(36,18,43,.3)'; x.beginPath(); x.ellipse(canvas.width / 2, canvas.height * 0.93, 46 * scale, 6 * scale, 0, 0, 7); x.fill();
      x.translate(canvas.width / 2, canvas.height / 2 + (move === 'float' ? 6 : 14) * scale); x.scale(1 + spring, 1 - spring);
      if (move === 'crawl') { x.translate(0, -Math.abs(Math.sin(t * 5)) * 3 * scale); x.drawImage(img, -img.width / 2, -img.height / 2); } else wave(x, img, img.width, img.height, { phase: t * 4, amp: still() ? 0 : (g.body === 'eel' ? 14 : 8) * scale, vertical: move === 'float', slices: 16 });
    }
    raf = still() ? 0 : requestAnimationFrame(frame);
  }
  const changed = () => { save(); boing = performance.now(); diet.textContent = APPETITE[dietOf(g)]; diet.className = `diet ${dietOf(g)}`; if (still()) requestAnimationFrame(frame); };
  const set = (k, v) => { g[k] = v; changed(); paint(true); };
  function paint(keep) {
    const y = keep ? body.scrollTop : 0;
    tabs.hidden = naming;
    tabs.replaceChildren(...TABS.map(([k, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === tab), onclick: (e) => { tab = k; paint(); tabs.querySelector('[aria-selected="true"]').focus(); } }, t)));
    if (naming) paintNaming(); else {
      const choices = (key, cls = '') => h('div', { class: `grid ${cls}` }, PARTS[key].map((p) => h('button', { class: 'opt', type: 'button', 'aria-pressed': String(g[key] === p.id), onclick: () => set(key, p.id) }, thumb({ ...g, [key]: p.id }, 92, { part: key }), p.label, p.diet && h('small', {}, APPETITE[p.diet]))));
      if (tab === 'skin') {
        body.replaceChildren(
          h('div', { class: 'seg' }, [['c1', 'Body'], ['c2', 'Pattern'], ['c3', 'Trim']].map(([k, t]) => { const dab = h('i', { class: 'dab' }); dab.style.background = COLORS[g[k]]; return h('button', { type: 'button', 'aria-pressed': String(k === ink), onclick: () => { ink = k; paint(true); } }, dab, t); })),
          h('div', { class: 'swatches' }, COLORS.map((c, i) => { const b = h('button', { type: 'button', 'aria-label': `Color ${i + 1}`, 'aria-pressed': String(g[ink] === i), onclick: () => set(ink, i) }); b.style.background = c; return b; })),
          choices('pattern'));
      } else if (tab === 'body') {
        body.replaceChildren(choices('body', 'four'), ...[['length', 'Length', 'Abbreviated', 'Extended'], ['heft', 'Heft', 'Missed lunch', 'Found lunch']].map(([k, t, lo, hi]) => h('label', { class: 'dial' }, h('span', {}, lo), h('input', { type: 'range', min: '0', max: '100', value: String(g[k]), 'aria-label': t, oninput: (e) => { g[k] = Number(e.target.value); changed(); } }), h('span', {}, hi))));
      } else body.replaceChildren(...(tab === 'mouth' ? [h('p', { class: 'small' }, 'Mouths decide the diet. Grazers live quietly. Hunters eat the neighbors.')] : []), choices(tab));
      foot.replaceChildren(h('button', { class: 'go', type: 'button', onclick: () => { naming = true; paint(); } }, 'Next: name it'));
    }
    body.scrollTop = y;
  }
  function paintNaming() {
    const count = h('span', { class: 'count' }), go = h('button', { class: 'go', type: 'button', onclick: async () => {
      const r = await doAct('release', draft, go);
      if (r) { store.set('reef.draft', null); sheet.close(); scene.release(r.creature); toast(r.message); }
    } }, 'Release it');
    const sync = () => { count.textContent = `${[...plaque.value].length} of ${LIMITS.plaque}`; go.disabled = !name.value.trim(); };
    const name = h('input', { type: 'text', maxLength: LIMITS.creatureName, value: draft.name, autocomplete: 'off', oninput: () => { draft.name = name.value; save(); sync(); } });
    const plaque = h('textarea', { rows: 4, maxLength: LIMITS.plaque, oninput: () => { draft.plaque = plaque.value; save(); sync(); } }, draft.plaque);
    body.replaceChildren(
      h('div', { class: 'plate' }, h('label', { class: 'field' }, 'Name', name), h('label', { class: 'field' }, 'Plaque, as a museum might put it', plaque, count)),
      h('div', { class: 'deeds' }, h('button', { class: 'plain', type: 'button', onclick: () => { draft.name = name.value = suggestName(); save(); sync(); } }, 'Name it for me'), h('button', { class: 'plain', type: 'button', onclick: () => { draft.plaque = plaque.value = suggestPlaque(g, bodyOf(g).noun); save(); sync(); } }, 'Write the plaque')),
      h('p', { class: 'small' }, `${DIET[dietOf(g)]} Starts small. Nobody can touch it for the first day.`));
    foot.replaceChildren(h('button', { class: 'plain', type: 'button', onclick: () => { naming = false; paint(); } }, 'Back'), go); sync();
  }
  changed(); paint(); open('New creature', { cls: 'maker', close: () => cancelAnimationFrame(raf), body: [stage, tabs, body, foot] });
  raf = requestAnimationFrame(frame);
}

// ---- Your page ---------------------------------------------------------
function myPage() {
  const linkButton = h('button', { class: 'plain', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(inviteLink()); linkButton.textContent = 'Copied'; } catch { linkButton.replaceWith(h('input', { type: 'text', readOnly: true, value: inviteLink(), 'aria-label': 'Invite link' })); } } }, 'Copy invite link');
  let sure = false;
  const skip = (hrs, label) => h('button', { class: 'plain', type: 'button', onclick: async (e) => { e.target.disabled = true; try { await api.lab({ skipHours: hrs }); await enter(); if (!gone.length) sheet.close(); } catch (err) { trouble(err); } } }, label);
  open(reef.me.name, { body: [
    h('p', { class: 'type' }, `${plural(reef.me.actionsLeft, 'action')} left. ${reef.me.actionsLeft < reef.me.actionsPerDay ? 'Fresh set' : 'Resets'} at midnight Eastern, in ${untilReset()}.`),
    facts(['Creatures', `${reef.me.creatures} of ${reef.me.maxCreatures}`], ['Reef so far', `${reef.totals.released} released, ${reef.totals.born ?? 0} born, ${reef.totals.eaten} eaten, ${reef.totals.dead - reef.totals.eaten} otherwise lost`], ['Water', reef.murk < 15 ? 'Clear' : reef.murk < 40 ? 'Lived in' : reef.murk < 60 ? 'Soupy. Plants would help.' : 'Harmful. Plant something.']),
    h('div', { class: 'deeds' }, linkButton, h('button', { class: 'plain', type: 'button', onclick: () => { setToken(null); store.set('reef.shown', null); gate.kept = { name: reef.me.name }; reef = null; gate('back'); } }, 'Sign out')),
    h('p', { class: 'small' }, 'On another device, open the invite link and use your name and PIN.'),
    reef.preview && h('h3', { class: 'day' }, 'Time machine (test tank only)'),
    reef.preview && h('p', { class: 'small' }, 'This tank is separate from the real one. Skip ahead to see what neglect does.'),
    reef.preview && h('div', { class: 'row' }, skip(24, 'Skip a day'), skip(72, '3 days'), skip(168, 'A week'), ...[['storm', 'Send a storm'], ['bloom', 'Grow algae'], ['egg', 'Leave an egg']].map(([k, t]) => h('button', { class: 'plain', type: 'button', onclick: async () => { try { await api.lab({ event: k }); await enter(); sheet.close(); } catch (err) { trouble(err); } } }, t)), h('button', { class: 'plain', type: 'button', onclick: async (e) => { if (!sure) { sure = true; e.target.textContent = 'Really empty it?'; return; } try { await api.lab({ wipe: true }); store.set('reef.shown', null); setToken(null); reef = null; gate(); } catch (err) { trouble(err); } } }, 'Empty the tank'))] });
}

// ---- Buttons -----------------------------------------------------------
$('btn-me').addEventListener('click', myPage);
$('btn-log').addEventListener('click', showLog);
$('btn-residents').addEventListener('click', () => residents());
$('dock').addEventListener('click', (e) => {
  const what = e.target.closest('button')?.dataset.do; if (!what) return;
  stopPlacing();
  if (what === 'release') maker(); else if (what === 'mischief') mischief(); else if (what === 'breed') breed();
  else if (outOfActions()) return;
  else if (what === 'feed') feed();
  else if (what === 'plant') picker('plant', 'Plant something', PLANTS, PLANT_ART, 'Plants clean the water and feed the grazers. They last two or three weeks.');
  else picker('decorate', 'Decorate', DECOR, DECOR_ART, 'More clutter, more places to hide from hunters. Four each. A fifth replaces your oldest.');
});

// ---- Staying current without burning the free plan --------------------
async function refresh() {
  if (!reef?.me || busy || document.hidden || Date.now() - lastSync < STALE_MS) return;
  const wasAway = Date.now() - lastSync > NEW_VISIT_MS; lastSync = Date.now();
  if (wasAway && !sheet.open) return enter();
  try { const r = await api.poll(reef.rev); if (!r.same) apply(r.reef); } catch (err) { if (err.code === 'signed-out' || err.code === 'no-key') trouble(err); }
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { const idle = Date.now() - lastTouch > IDLE_MS; lastTouch = Date.now(); if (idle) refresh(); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastTouch = Date.now(); refresh(); } });
setInterval(() => { if (Date.now() - lastTouch < IDLE_MS) refresh(); }, POLL_MS);
addEventListener('hashchange', () => { if (readKey() && !reef?.me) location.reload(); });

if (location.hostname === 'localhost') window.reefDebug = { scene, get reef() { return reef; } };
// Signs are painted once, so the lettering has to be here first.
const lettering = Promise.all(['700 40px "Barlow Condensed"', '500 20px "Barlow Condensed"'].map((f) => document.fonts.load(f))).catch(() => {});
Promise.race([lettering, new Promise((r) => setTimeout(r, 1500))]).then(() => { if (!readKey()) noKey(); else if (!signedIn()) gate(); else enter(); });
