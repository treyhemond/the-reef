import { api, readKey, inviteLink, signedIn, setToken, store } from './api.js';
import { createScene } from './scene.js';
import { sprite, wave, thumb, itemThumb, PLANT_ART, DECOR_ART, MISCHIEF_ART, drawEgg } from './art.js';
import { SPECIES, PLANTS, DECOR, EXTRA_DECOR, MISCHIEF, LIMITS, ageText, conditionOf, stageOf, dietOf, bodyOf, randomGenes, validGenes, article } from './shared/parts.js';
import { VISITORS, SHELLS, PRIZES, BOTTLE_MAX, unlocked } from './shared/finds.js';
import { SHELL_ART, PRIZE_ART, visitorThumb } from './finds-art.js';
import { createSound } from './sound.js';
import { suggestName, suggestPlaque } from './words.js';
import { PLACES, mix, paintView } from './places.js';
import { CHAPTERS, STAGES, chapterOf, traitOf } from './shared/story.js';
import { LANDMARK_ART, CALF } from './landmarks.js';
import { weigh, headlines } from './shared/news.js';
import { portrait, group, news, toFile, canShare, save } from './postcard.js';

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

const sound = createSound();
const scene = createScene($('tank'), { onTap, onNoise: sound.play });
scene.setReduced(motion.matches);
scene.setPlace(store.get('reef.place')); // your own view: nobody else sees it change
const lights = (on) => { if (on) scene.arrive(); else scene.dark(); };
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
    h('div', { class: 'head' }, ...[head ?? h('h2', { id: 'sheet-title' }, title)].flat().filter(Boolean), !locked && h('button', { class: 'close', type: 'button', 'aria-label': 'Close', onclick: () => sheet.close() }, '×') || ''),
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
let outside = false; // only a press that began outside the card closes it
sheet.addEventListener('pointerdown', (e) => { outside = e.target === sheet; });
sheet.addEventListener('click', (e) => { if (outside && e.target === sheet && !sheet.dataset.locked) sheet.close(); });

let toastTimer;
const toastBox = $('toast');
// `high` keeps it off the sand, for when something just landed there.
function toast(text, bad, high) { const t = toastBox; if (sheet.open) sheet.append(t); else $('glass').append(t); t.textContent = text; t.className = `show${bad ? ' bad' : ''}${high ? ' high' : ''}`; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, 5200); }
sheet.addEventListener('close', () => $('glass').append(toastBox));

// ---- State from the server --------------------------------------------
const INCIDENTS = new Set(['eaten', 'eatenFamily', 'betrayed', 'revenge', 'starved', 'sick', 'nerves', 'oldAge', 'missing', 'lost', 'glassBolt', 'stormHit', 'blownAway']);
/** If that helped the chapter along more than usual, say so. */
function thanks(o) { const ch = reef.story.chapter; if (o?.story > 1 && ch && o.message) o.message += ` ${chapterOf(ch.kind).short}: ${ch.done} of ${ch.goal}.`; return o; }
function apply(next) {
  const was = reef?.story?.chapter, ch = next.story.chapter;
  if (was && ch && was.at === ch.at && ch.stage > was.stage) setTimeout(() => { if (!sheet.open && !placing) chapterSheet(); }, 3200); // give them a moment to see it land
  const spent = reef?.me?.id === next.me.id && reef?.me?.actionsLeft > next.me.actionsLeft;
  reef = next; skew = next.now - Date.now(); lastSync = Date.now();
  const last = Math.max(next.openedAt, next.graves[0]?.diedAt ?? 0, ...next.log.filter((e) => INCIDENTS.has(e.kind)).map((e) => e.t));
  const read = readBottles(); for (const b of next.bottles) b.read = b.by === next.me.id || read.includes(b.id);
  next.quiet = Math.floor((next.now - last) / 864e5);
  scene.setReef(next);
  sound.mood({ night: scene.stats().light === 'night', storm: next.event?.kind === 'storm' ? 1 - Math.min(1, Math.max(0, (next.event.endsAt - next.now) / (next.event.endsAt - next.event.at))) : 0, giant: next.visitor?.kind === 'rightwhale' });
  $('hud').hidden = $('dock').hidden = false; document.body.classList.remove('closed');
  $('pips').replaceChildren(...Array.from({ length: next.me.actionsPerDay }, (_, i) => h('i', { class: i < next.me.actionsLeft ? 'on' : spent && i === next.me.actionsLeft ? 'pop' : '' })));
  $('btn-me').setAttribute('aria-label', `${next.me.name}: ${plural(next.me.actionsLeft, 'action')} left today. Open your page.`);
  for (const b of $('dock').children) b.classList.toggle('spent', !next.me.actionsLeft || (b.dataset.do === 'release' && (!next.me.releasesLeft || next.me.creatures >= next.me.maxCreatures)));
  paintBanner();
  $('tank').setAttribute('aria-label', `The reef: ${plural(next.creatures.filter((c) => c.status === 'alive').length, 'creature')} swimming. Everyone is listed under the menu button.`);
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
/** The daily things that don't cost an action. */
async function doFree(type, extra, button) {
  if (busy) return null;
  busy = true; if (button) button.disabled = true;
  try { const r = await api.free(type, extra); if (type === 'dig') scene.dug(extra.id, r.outcome.shell); apply(r.reef); return r.outcome; } catch (err) { trouble(err); return null; } finally { busy = false; if (button) button.disabled = false; }
}
async function doAct(type, extra, button) {
  if (busy) return null;
  busy = true; if (button) button.disabled = true;
  try { const r = await api.act(type, extra); apply(r.reef); return thanks(r.outcome); } catch (err) { trouble(err); return null; } finally { busy = false; if (button) button.disabled = false; }
}
const outOfActions = () => { if (reef.me.actionsLeft) return false; toast(`You’re done for today. More at midnight Eastern, in ${untilReset()}.${reef.me.shells.length ? ` There’s still something in the sand, though.` : ''}`); return true; };
function untilReset() { const m = Math.max(1, Math.round((reef.me.resetAt - now()) / 60000)); return m < 60 ? plural(m, 'minute') : `${plural(Math.floor(m / 60), 'hour')}${m % 60 ? ` ${m % 60} min` : ''}`; }

// ---- Getting in --------------------------------------------------------
function backdrop() {
  if (reef) return;
  const creatures = Array.from({ length: 12 }, (_, i) => ({ id: `demo${i}`, status: 'alive', genes: randomGenes(), size: 0.6 + (i % 5) * 0.14, hunger: 20, health: 100, stress: 0, name: '' }));
  scene.setReef({ now: Date.now(), murk: 5, creatures, graves: [], decor: [{ id: 'a', kind: 'flamingo', x: 0.42, z: 0.7 }], plants: ['mangrove', 'anemone', 'grass', 'fan', 'sargassum'].map((kind, i) => ({ id: `p${i}`, kind, x: 0.33 + i * 0.09, z: (i * 0.37) % 1 })) });
}
const shutUp = () => { if (placing) stopPlacing(); $('hud').hidden = $('dock').hidden = $('event').hidden = true; document.body.classList.add('closed'); };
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
  open('The Reef', {
    cls: 'gate', locked: true, foot: go, head: h('div', {}, h('h2', { id: 'sheet-title' }, 'The Reef'), h('p', { class: 'by' }, back ? 'Welcome back. Things have happened.' : 'A shared tank of real Florida animals. You and your friends are lightly responsible for it.')),
    body: h('form', { class: 'body', id: 'gate', novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); err.textContent = ''; go.disabled = true;
      try { const r = await api.enter(name.value, pin.value, mode); setToken(r.token); gate.kept = null; reef = null; sheet.dataset.locked = ''; await enter(r.isNew); } catch (x) { if (x.code === 'no-key') noKey(); else err.textContent = x.message; } finally { go.disabled = false; }
    } },
    h('div', { class: 'seg' }, seg('new', 'I’m new here'), seg('back', 'I’ve been here')),
    h('div', { class: 'two-up' }, h('label', { class: 'field' }, 'Name', name), h('label', { class: 'field' }, back ? 'Your PIN' : 'Pick a PIN', pin)),
    !back && h('p', { class: 'small' }, 'Four to eight digits, to get back in from another phone. Not your bank PIN. It’s a fish game.'), err),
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
    if (arriving) greet();
  } catch (err) { lights(true); if (!reef) { backdrop(); if (!['signed-out', 'no-key'].includes(err.code)) return offline(err); } trouble(err); }
}
/** One line on the way in, if there's something you'd kick yourself for missing. */
function greet() {
  const { ask } = reef.me, { chapter: ch, past } = reef.story, last = past.at(-1), seen = (k, v) => { const same = store.get(k) === String(v); store.set(k, String(v)); return same; };
  if (ask && !seen('reef.ask', ask.id)) return askSheet();
  if (last && !seen('reef.recap', last.at) && last.by[reef.me.id]) return recap(last);
  if (ch && !seen('reef.chapter', ch.at)) return chapterSheet();
  const v = reef.visitor, letter = reef.bottles.find((b) => !b.read);
  if (v && store.get('reef.giant') !== v.id) { store.set('reef.giant', v.id); toast(`A ${giantOf(v.kind).noun} is passing through. Look behind everyone.`); } else if (letter) toast(`There’s a bottle from ${playerName(letter.by)} at the surface.`);
}
const offline = (err) => open('Glass fogged up', { cls: 'gate', locked: true, body: h('p', { class: 'type' }, err.message), foot: h('button', { class: 'go', type: 'button', onclick: () => { sheet.dataset.locked = ''; enter(); } }, 'Try again') });
function welcome() {
  open('Welcome to Florida', { body: [
    h('p', { class: 'type' }, `Hello, ${reef.me.name}. You get ${reef.me.actionsPerDay} actions a day: release an animal, feed everyone, or decorate. Tap a resident for the rest.`),
    h('p', { class: 'type' }, 'Touching the water is free. Stir it. Hold still and they come to you. Hold one to pet it, and pinch for a closer look. Three things wash into the sand each day, just for you.'),
    h('p', { class: 'type' }, 'The tank carries on without you. They get hungry, wander off and eat each other.')],
  foot: h('button', { class: 'go', type: 'button', 'data-focus': true, onclick: () => maker() }, 'Choose your first animal') });
}

// ---- Log ---------------------------------------------------------------
const clockText = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(' AM', 'a').replace(' PM', 'p');
function dayText(t) { const d = new Date(t).toDateString(); return d === new Date(now()).toDateString() ? 'Today' : d === new Date(now() - 864e5).toDateString() ? 'Yesterday' : new Date(t).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }); }
function logList(entries) {
  const out = []; let day = null, list;
  for (const e of [...entries].reverse()) { const d = dayText(e.t); if (d !== day) { day = d; out.push(h('h3', { class: 'day' }, d), list = h('ul', { class: 'log' })); } list.append(h('li', {}, h('time', {}, clockText(e.t)), h('span', {}, e.text))); }
  return out;
}
// A resident in its own bit of water, which says how it's doing.
const mini = (c, px, dead) => h('span', { class: `mini${dead ? ' grave' : ` ${conditionOf(c).mood}`}` }, thumb(c.genes, px, { hat: c.hat }));
function whoArt(e) {
  for (const id of e.who ?? []) { const g = reef.graves.find((x) => x.id === id); if (g) return mini(g, 60, true); const c = reef.creatures.find((x) => x.id === id); if (c) return mini(c, 60); }
  return null;
}
function whileGone() {
  const n = (...k) => gone.filter((e) => k.includes(e.kind)).length;
  const deaths = n('eaten', 'eatenFamily', 'betrayed', 'revenge', 'starved', 'sick', 'nerves', 'oldAge', 'lost');
  const facts = [[n('release'), 'arrival', 'arrivals'], [n('born', 'bornOdd', 'bornTwins', 'hatchSit', 'hatchSing', 'hatchShake'), 'birth', 'births'], [deaths, 'funeral', 'funerals'], [n('missing', 'glassBolt'), 'disappearance', 'disappearances'], [n('glass', 'lunch', 'rumour', 'hat', 'backfire', 'glassBolt'), 'unkind act', 'unkind acts']].filter(([x]) => x);
  const top = [...gone].sort((a, b) => weigh(b) - weigh(a) || b.seq - a.seq).slice(0, 7).sort((a, b) => a.seq - b.seq);
  const rest = gone.filter((e) => !top.includes(e)), more = h('div');
  const hrs = Math.round(awayMs / 36e5), away = hrs < 1 ? 'Less than an hour' : hrs < 36 ? plural(hrs, 'hour') : plural(Math.round(hrs / 24), 'day');
  open('While you were gone', {
    close: () => lights(true),
    body: [h('p', { class: 'small' }, `${away}. ${facts.length ? `${facts.map(([x, a, b]) => `${x} ${x === 1 ? a : b}`).join(', ')}.` : 'Nothing died. Suspicious.'}`),
      h('ul', { class: 'log big' }, top.map((e, i) => { const art = whoArt(e), li = h('li', { class: art ? '' : 'wide' }, art, h('span', {}, e.text)); li.style.animationDelay = `${0.1 + i * 0.07}s`; return li; })),
      rest.length > 0 && h('button', { class: 'link', type: 'button', onclick: (e) => { e.target.remove(); more.append(...logList(rest)); } }, `And ${plural(rest.length, 'lesser event')}`), more,
      newsButton(() => (newborn() ? nameBaby(newborn()) : greet()))],
    foot: h('button', { class: 'go', type: 'button', 'data-focus': true, onclick: () => (newborn() ? nameBaby(newborn()) : (sheet.close(), greet())) }, newborn() ? 'Meet your baby' : deaths ? 'View the survivors' : 'Dive in'),
  });
}

// ---- Residents and plaques --------------------------------------------
const RANK = { missing: 0, dire: 1, poor: 2, hungry: 3, ok: 4, good: 5 };
/** Everything there is to read, behind one button. */
function book(tab = 'here') {
  const seg = h('div', { class: 'seg six' }, [['here', 'Here'], ['story', 'Story'], ['guide', 'Guide'], ['log', 'Log'], ['former', 'Former'], ['records', 'Records']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === tab), onclick: () => book(k) }, t)));
  const item = (art, name, sub, onclick) => h('li', {}, h('button', { type: 'button', onclick }, art, h('span', {}, h('b', {}, name), sub)));
  const note = (text) => h('p', { class: 'type' }, text), show = (title, ...body) => open(title, { body: [seg, ...body] });
  if (tab === 'story') return show('Story', ...storySoFar());
  if (tab === 'guide') return show('Field guide', ...fieldGuide());
  if (tab === 'records') return show('Records', recordBook());
  if (tab === 'log') return show('Log', h('p', { class: 'small' }, `${plural(reef.quiet, 'day')} since the last incident.`), newsButton(), ...(reef.log.length ? logList(reef.log) : [note('Nothing yet. Enjoy it.')]));
  if (tab === 'former') return show(`${plural(reef.graves.length, 'former resident')}`, reef.graves.length ? h('ul', { class: 'people' }, reef.graves.map((g) => item(mini(g, 72, true), g.name, `${g.cause}. ${ageText(g.bornAt, g.diedAt)}.`, () => epitaph(g)))) : note('No deaths yet. Give it time.'));
  const here = [...reef.creatures].sort((a, b) => RANK[conditionOf(a).mood] - RANK[conditionOf(b).mood]);
  return show(plural(here.length, 'resident'), here.length ? h('ul', { class: 'people' }, here.map((c) => item(mini(c, 72), c.name, `${mine(c) ? 'Yours' : playerName(c.owner)}. ${conditionOf(c).text}`, () => card(c.id)))) : note('Nobody lives here. It’s very clean.'),
    here.some((c) => c.status === 'alive') && h('button', { class: 'link', type: 'button', onclick: groupPhoto }, 'Take a group photo'));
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

// ---- The field guide ---------------------------------------------------
const giantOf = (kind) => VISITORS.find((v) => v.id === kind);
const onDate = (t) => new Date(t).toLocaleDateString([], { month: 'long', day: 'numeric' });
const credit = (id) => (id === reef.me.id ? 'you' : id === 'all' ? 'everyone' : playerName(id));
const counts = () => [Object.keys(reef.guide.animals).length, Object.keys(reef.guide.shells).length];
const isOpen = (p) => unlocked(p, ...counts());
function fieldGuide() {
  const { animals, visitors, shells } = reef.guide, [n, m] = counts(), next = PRIZES.find((p) => p.animals && !isOpen(p));
  const page = (known, art, label, sub, go) => h('button', { class: `opt${known ? '' : ' unknown'}`, type: 'button', disabled: !known, onclick: go }, art, h('span', {}, label, sub && h('small', {}, sub)));
  const back = () => book('guide');
  return [
    h('p', { class: 'small' }, `${n} of ${SPECIES.length} animals have lived here. ${next ? `At ${next.animals}, everyone gets ${article(next.label)} ${next.label.toLowerCase()} to decorate with.` : 'That’s all of them. The rocket is yours.'}`),
    h('div', { class: 'tally', role: 'progressbar', 'aria-label': 'Animals found', 'aria-valuemin': '0', 'aria-valuemax': String(SPECIES.length), 'aria-valuenow': String(n) }, SPECIES.map((_, i) => h('i', { class: `${i < n ? 'on' : ''}${PRIZES.some((p) => p.animals === i + 1) ? ' mark' : ''}` }))),
    h('div', { class: 'grid' }, SPECIES.map((x) => { const p = animals[x.id], genes = { species: x.id, tone: 0, length: 50, heft: 50 }; return page(p, thumb(genes, 78), x.label, null, () => entry(x.label, thumb(genes, 170), `${DIET[x.diet]} ${x.fact}`, [['First', `${p.name}, brought by ${credit(p.by)}`], ['Since', onDate(p.at)], ['So far', plural(p.n, 'resident')]], back)); })),
    h('h3', { class: 'day' }, 'Passing through'),
    h('div', { class: 'grid' }, VISITORS.map((x) => { const p = visitors[x.id]; return page(p, visitorThumb(x.id, 78), x.label, p ? null : x.when, () => entry(x.label, visitorThumb(x.id, 230), x.fact, [['First seen', `by ${credit(p.by)}, ${onDate(p.at)}`], ['Visits', `${p.n}`], ['Comes in', x.when.toLowerCase()]], back)); })),
    h('h3', { class: 'day' }, 'Out of the sand'),
    h('p', { class: 'small' }, `${m} of ${SHELLS.length} found. ${m < SHELLS.length ? 'Find them all and there’s a chest to keep them in.' : 'The chest is under Decorate.'} ${sandText()}`),
    h('div', { class: 'grid' }, SHELLS.map((x) => { const p = shells[x.id], yours = reef.me.shellsHad[x.id] ?? 0; return page(p, itemThumb(SHELL_ART[x.id], 74), x.label, p ? `${yours} yours` : null, () => entry(x.label, itemThumb(SHELL_ART[x.id], 130), x.fact, [['First', `dug up by ${credit(p.by)}, ${onDate(p.at)}`], ['Found', `${p.n}, ${yours} by you`]], back)); })),
  ];
}
const sandText = () => (reef.me.shells.length ? `${reef.me.shells.length} still in the sand for you today.` : 'You’ve found all of today’s.');
const entry = (title, art, text, rows, back) => open(title, { cls: 'entry', body: [h('div', { class: 'pair' }, art), h('p', { class: 'type' }, text), facts(...rows)], foot: back && h('button', { class: 'plain', type: 'button', 'data-focus': true, onclick: back }, 'Back to the guide') });
function giantSheet() {
  const v = reef.visitor; if (!v) return; const x = giantOf(v.kind), others = v.seen.filter((id) => id !== reef.me.id).map(playerName);
  entry(x.label, visitorThumb(x.id, 230), x.fact, [['Leaving', `in about ${spell(v.endsAt - now())}`], ['Seen by', ['you', ...others].join(', ')]]);
}
/** For anyone who hasn't dug yet. The first one is always a find. */
function pointAtSand() { if (sheet.open || placing || document.hidden || !reef?.me || !reef.me.shells.length || Object.keys(reef.me.shellsHad).length) return; scene.showShell(); toast('Something’s sticking out of the sand. Tap it.', false, true); }
async function digUp(id) { const r = await doFree('dig', { id }); if (r) toast(`${r.message}${reef.me.shells.length ? ` ${reef.me.shells.length} more out there today.` : ' That’s all of today’s.'}`, false, true); }

// ---- Bottles -----------------------------------------------------------
function readBottles() { try { return JSON.parse(store.get('reef.bottles')) ?? []; } catch { return []; } }
function bottle(id) {
  const b = reef.bottles.find((x) => x.id === id); if (!b) return;
  if (!b.read) { sound.play('cork'); b.read = true; store.set('reef.bottles', JSON.stringify([...readBottles(), id].slice(-40))); scene.setReef(reef); }
  const own = b.by === reef.me.id, take = h('button', { class: 'plain', type: 'button', onclick: async () => { const r = await doFree('bottle', { remove: id }, take); if (r) { sheet.close(); toast(r.message); } } }, 'Take it back');
  open('Message in a bottle', { cls: 'letter', body: [h('blockquote', {}, b.text), h('p', { class: 'by' }, `${own ? 'You' : playerName(b.by)}, ${dayText(b.at).toLowerCase()} at ${clockText(b.at)}`)],
    foot: own ? take : reef.me.bottlesLeft ? h('button', { class: 'go', type: 'button', onclick: () => writeBottle() }, 'Send one back') : null });
}
function writeBottle() {
  const count = h('span', { class: 'count' }), go = h('button', { class: 'go', type: 'button', disabled: true, onclick: async () => { const r = await doFree('bottle', { text: text.value }, go); if (r) { store.set('reef.letter', null); sheet.close(); sound.play('plop'); toast(r.message); const mine = reef.bottles.findLast((b) => b.by === reef.me.id); if (mine) scene.lookAt(mine.x); } } }, 'Throw it in');
  const sync = () => { count.textContent = `${[...text.value].length} of ${BOTTLE_MAX}`; go.disabled = !text.value.trim(); };
  const text = h('textarea', { rows: 4, maxLength: BOTTLE_MAX, 'data-focus': true, oninput: () => { store.set('reef.letter', text.value); sync(); } }, store.get('reef.letter') ?? '');
  sync(); open('Message in a bottle', { cls: 'letter', body: [h('label', { class: 'field' }, 'Everyone can read it, for three days', text, count)], foot: go });
}

// ---- Postcards ---------------------------------------------------------
async function postcard(title, making, back) {
  try {
    const picture = await making, row = h('div', { class: 'row' }, h('button', { class: 'go', type: 'button', disabled: true }, 'Developing…'));
    picture.setAttribute('role', 'img'); picture.setAttribute('aria-label', `Postcard of ${title}`);
    open('Postcard', { cls: 'postcard', close: back, body: [picture, h('p', { class: 'small' }, 'Just a picture. The invite link isn’t in it.')], foot: row });
    // Drawing it is instant. Turning it into a file can take seconds on a slow machine.
    const file = await toFile(picture, `the-reef-${title}`), shares = canShare(file) && matchMedia('(pointer: coarse)').matches;
    const send = async () => { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') { save(file); toast('Saved as a picture instead.'); } } };
    row.replaceChildren(...[shares && h('button', { class: 'go', type: 'button', onclick: send }, 'Send it'), h('button', { class: shares ? 'plain' : 'go', type: 'button', onclick: () => { save(file); toast('Saved. Do with it what you will.'); } }, 'Save picture')].filter(Boolean));
  } catch { toast('The photographer has let us down. Try again.', true); }
}
function groupPhoto() {
  const here = reef.creatures.filter((c) => c.status === 'alive'), away = reef.creatures.length - here.length;
  const when = new Date(now()).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
  postcard('the group', group({ view: scene.view(), creatures: here, title: `${plural(here.length, 'resident')}, ${when}`, note: `${away ? `${away} missing. ` : ''}${reef.totals.eaten ? `${plural(reef.totals.eaten, 'former resident')} present inside others.` : 'Nobody has been eaten yet.'}` }));
}
/** The day so far, for people who aren't looking. Where a group event gets its group. */
const newsButton = (back) => h('button', { class: 'link', type: 'button', onclick: () => newsCard(back) }, 'Send today’s news to the group chat');
function newsCard(back) {
  const top = headlines(reef.log, now()), e = reef.event, k = e && EVENT[e.kind], full = e && e.done >= e.need, ch = reef.story.chapter;
  const find = (id) => { const g = reef.graves.find((x) => x.id === id); return g ? { ...g, dead: true } : reef.creatures.find((x) => x.id === id); };
  const cast = [...new Set([...top].sort((a, b) => weigh(b) - weigh(a)).map((x) => x.who?.[0]).filter(Boolean))].map(find).filter(Boolean);
  for (const c of reef.creatures) if (cast.length < 3 && c.status === 'alive' && !cast.some((x) => x.id === c.id)) cast.push(c);
  const living = reef.creatures.filter((c) => c.status === 'alive').length, away = reef.creatures.length - living;
  postcard('today', news({
    view: scene.view(), cast: cast.slice(0, 3), lines: top.length ? top.map((x) => x.text) : ['Nothing happened today. Everyone is being very careful about it.'],
    date: new Date(now()).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }),
    wanted: !e && ch && !ch.doneAt ? [`${chapterOf(ch.kind).title}: help wanted`, `${ch.done} of ${ch.goal} done, ${spell(ch.endsAt - now())} left`] : e && [full ? `${k.title}: ready for it` : `${k.title}: help wanted`, `${e.done} of ${e.need} ${k.unit}, ${k.left(spell(e.endsAt - now()))}`],
    note: `${plural(living, 'resident')}${away ? `, ${away} missing` : ''}. ${location.host}`,
  }), back);
}
function bar(value, label) { const fill = h('i', { class: value < 40 ? 'low' : '' }); fill.style.width = `${value}%`; return h('div', { class: 'bar', role: 'meter', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(value) }, fill); }
const meter = (label, value) => h('div', {}, label, bar(value, label));
const DIET = { grazer: 'Peaceful. Eats nobody.', omnivore: 'Opportunist. Eats neighbors when desperate.', hunter: 'Hunter. Sees neighbors as lunch.' };
const NO_BREED = { missing: 'Missing', taken: 'Seeing someone', young: 'Too young', resting: 'Needs a few days', hungry: 'Too hungry to think about it', unwell: 'Not feeling up to it' };
const facts = (...rows) => h('dl', { class: 'facts' }, rows.filter(Boolean).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));
const plaqueHead = (name, by) => h('div', {}, h('h2', { id: 'sheet-title' }, name), h('p', { class: 'by' }, by));
// Everything you can do to a resident, one row, same size, no surprises about where it went.
const deeds = (...list) => { const real = list.filter(Boolean); return real.length ? h('div', { class: 'deeds' }, real.map(([label, onclick]) => h('button', { class: 'plain', type: 'button', onclick }, label))) : null; };
function card(id) {
  const c = reef.creatures.find((x) => x.id === id); if (!c) return;
  const partner = c.seeing && reef.creatures.find((x) => x.id === c.seeing);
  const pal = reef.creatures.find((x) => x.id === c.friend), held = reef.records.filter((r) => r.id === c.id);
  const by = `${stageOf(c, now())[0].toUpperCase()}${stageOf(c, now()).slice(1)} ${bodyOf(c.genes).noun}, ${c.owner === 'all' ? 'raised by everyone' : `${c.parents ? 'kept' : 'brought'} by `}`;
  const can = c.status === 'alive' && reef.me.actionsLeft && reef.me.mischiefLeft;
  const next = (d) => { const i = reef.creatures.indexOf(c), n = reef.creatures.length; card(reef.creatures[(i + d + n) % n].id); sheet.querySelector(d < 0 ? '.prev' : '.next')?.focus({ preventScroll: true }); };
  const { mood, text } = conditionOf(c);
  open(c.name, {
    cls: 'plaque see-through', close: () => scene.focus(null),
    head: [plaqueHead(c.name, `${by}${c.owner === 'all' ? '' : mine(c) ? 'you' : playerName(c.owner)}`), reef.creatures.length > 1 && h('div', { class: 'stroll' }, h('button', { class: 'prev', type: 'button', 'aria-label': 'Previous resident', onclick: () => next(-1) }), h('button', { class: 'next', type: 'button', 'aria-label': 'Next resident', onclick: () => next(1) }))],
    body: [c.plaque && h('blockquote', {}, c.plaque),
      h('p', { class: `state ${mood}` }, text),
      reef.me.ask?.c === c.id && h('button', { class: 'go', type: 'button', onclick: askSheet }, `${c.name} needs a word`),
      traitOf(c.trait) && h('p', { class: 'small' }, h('b', {}, `${traitOf(c.trait).label}. `), traitOf(c.trait).blurb),
      c.deeds.length > 0 && h('p', { class: 'small' }, `${c.deeds.join('. ')}.`),
      c.status === 'alive' && h('div', { class: 'meters' }, meter('Fed', 100 - c.hunger), meter('Health', c.health), meter('Calm', 100 - c.stress)),
      deeds(mine(c) && c.unnamed && ['Name it properly', () => nameBaby(c)],
        mine(c) && !c.noBreed && reef.me.breedsLeft > 0 && reef.me.actionsLeft > 0 && ['Set up a date', () => breed(c.id)],
        can && ['Be unkind', () => mischief(c.id)],
        c.status === 'alive' && ['Postcard', () => postcard(c.name, portrait({ view: scene.view(), genes: c.genes, hat: c.hat, name: c.name, by: `${by}${c.owner === 'all' ? '' : playerName(c.owner)}`, plaque: c.plaque, note: text }))]),
      h('details', {}, h('summary', {}, 'More'), h('p', { class: 'small' }, `${bodyOf(c.genes).label}. ${DIET[dietOf(c.genes)]} ${bodyOf(c.genes).fact}`), facts(['Age', ageText(c.bornAt, now())], c.parents && ['Parents', c.parents.join(' and ')], partner && ['Seeing', partner.name], pal && ['Friend', pal.name], c.grudge && ['Hates', `${c.grudge.name}${c.grudge.over ? `, who ate ${c.grudge.over}` : ''}`], held.length > 0 && ['Holds', `Reef record: ${held.map((r) => RECORD[r.key][0].toLowerCase()).join(', ')}`], mine(c) && c.noBreed && ['Dating', NO_BREED[c.noBreed]], c.shunned && ['Status', 'Shunned. Eats last.'], c.hat && ['Wearing', 'A hat. Not by choice.'], c.meals.length && ['Has eaten', c.meals.join(', ')]))],
  });
  if (c.status === 'alive') scene.focus(id, cover());
}
function epitaph(g) {
  open(g.name, { cls: 'plaque', head: plaqueHead(g.name, `Former ${g.noun}, brought by ${g.owner === reef.me.id ? 'you' : g.maker}`), body: [h('div', { class: 'shrine' }, h('span', { class: 'grave' }, thumb(g.genes, 170))), g.plaque && h('blockquote', {}, g.plaque), facts(['Cause', g.cause], traitOf(g.trait) && ['Nature', traitOf(g.trait).label], g.deeds?.length && ['Known for', `${g.deeds.join('. ')}.`], ['Reached', ageText(g.bornAt, g.diedAt)], g.meals.length && ['Had eaten', g.meals.join(', ')]),
    deeds(['Postcard', () => postcard(g.name, portrait({ view: scene.view(), genes: g.genes, name: g.name, by: `Former ${g.noun}, brought by ${g.maker}`, plaque: g.plaque, note: `${g.cause}. ${ageText(g.bornAt, g.diedAt)}.`, dead: true }))])] });
}
function onTap(hit) {
  if (!reef?.me) return;
  if (hit.creature) card(hit.creature); else if (hit.shell) digUp(hit.shell); else if (hit.bottle) bottle(hit.bottle); else if (hit.visitor) giantSheet(); else if (hit.event) eventSheet(); else if (hit.landmark) landmark(hit.landmark); else if (hit.grave) epitaph(hit.grave);
  else if (hit.item) { const kind = [...PLANTS, ...DECOR, ...PRIZES, ...EXTRA_DECOR].find((k) => k.id === hit.item.kind); toast(`${kind.label}${hit.item.owner === 'all' ? '' : `, from ${hit.item.owner === reef.me.id ? 'you' : playerName(hit.item.owner)}`}. ${kind.blurb}`, false, true); }
}

// ---- Actions -----------------------------------------------------------
// Pick up the tin, then touch the water. It lands where you put it.
function feed() {
  const here = reef.creatures.filter((c) => c.status === 'alive'), n = (at) => here.filter((c) => c.hunger >= at).length;
  placing = { feeding: true }; strip(n(60) ? `${n(60)} hungry. Touch the water to feed them` : n(15) ? 'Nobody’s desperate. Touch the water to feed them' : 'Nobody’s hungry. Touch the water anyway', 'Drop it in');
  scene.awaitTouch(scoop);
}
async function scoop(where) { const r = await doAct('feed', {}, $('placing').children[2]); if (r) { stopPlacing(); scene.feed(r.fed, where); toast(r.message); } }
function decorate() {
  const shelf = (type, kinds, art) => h('div', { class: 'grid' }, kinds.map((k) => h('button', { class: 'opt', type: 'button', onclick: () => { sheet.close(); startPlacing({ type, kind: k.id, label: k.label, art: art[k.id] }); } }, itemThumb(art[k.id], 74), k.label)));
  const prizes = h('div', { class: 'grid' }, PRIZES.map((k) => h('button', { class: `opt${isOpen(k) ? '' : ' unknown'}`, type: 'button', disabled: !isOpen(k), onclick: () => { sheet.close(); startPlacing({ type: 'decorate', kind: k.id, label: k.label, art: PRIZE_ART[k.id] }); } }, itemThumb(PRIZE_ART[k.id], 74), h('span', {}, k.label, !isOpen(k) && h('small', {}, k.animals ? `${k.animals} animals` : `${k.shells} finds`)))));
  open('Decorate', { body: [h('p', { class: 'small' }, 'Plants clean the water and feed the peaceful ones.'), shelf('plant', PLANTS, PLANT_ART), h('p', { class: 'small' }, 'Clutter gives them somewhere to hide. Four each, then your oldest goes.'), shelf('decorate', DECOR, DECOR_ART), h('p', { class: 'small' }, 'Earned by filling in the field guide.'), prizes] });
}
// It hovers where it'll go. Drag it about, then commit.
function strip(text, go) { const [say, , yes] = $('placing').children; say.textContent = text; yes.textContent = go; $('placing').hidden = false; toastBox.className = ''; yes.focus({ preventScroll: true }); }
function startPlacing(p) { placing = p; strip(`Slide the ${p.label.toLowerCase()} into place`, 'Put it here'); scene.ghost(p); }
function stopPlacing() { placing = null; $('placing').hidden = true; scene.awaitTouch(null); scene.ghost(null); }
$('placing').children[1].addEventListener('click', stopPlacing);
$('placing').children[2].addEventListener('click', async (e) => { const p = placing; if (!p) return; if (p.feeding) { scoop(scene.middle()); return; } const r = await doAct(p.type, { kind: p.kind, x: scene.ghostX() }, e.target); if (r) { stopPlacing(); toast(r.message, false, true); } });
$('tank').addEventListener('keydown', (e) => { if (placing && e.key === 'Enter') $('placing').children[2].click(); });
addEventListener('keydown', (e) => { if (placing && e.key === 'Escape') stopPlacing(); });

function mischief(id) {
  if (outOfActions()) return;
  const c = reef.creatures.find((x) => x.id === id); if (!c) return;
  let kind = null; const go = h('button', { class: 'go', type: 'button', disabled: true, onclick: async () => { const r = await doAct('mischief', { kind, target: id }, go); if (r) { sheet.close(); scene.jolt(r.target); toast(r.message); } } }, 'Pick a crime');
  const why = (m) => (m.harmful && c.offLimits === 'new' ? 'Too new. Give it a day.' : m.harmful && c.offLimits ? 'It’s had enough for one day.' : null);
  const grid = h('div', { class: 'grid two' }, MISCHIEF.map((m) => h('button', { class: 'opt', type: 'button', disabled: !!why(m), 'aria-pressed': 'false', onclick: (e) => { kind = m.id; for (const b of grid.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); go.disabled = false; go.textContent = 'Do it'; } }, itemThumb(MISCHIEF_ART[m.id], 54), h('span', {}, m.label, h('small', {}, why(m) ?? m.blurb)))));
  open(`Be unkind to ${c.name}`, { body: [grid, h('p', { class: 'small' }, 'One a day. The log will name you. It sometimes backfires onto one of your own.')], foot: go });
}

// ---- Breeding ----------------------------------------------------------
function breed(id) {
  if (outOfActions()) return;
  if (reef.me.creatures >= reef.me.maxCreatures) return toast(`You have all ${reef.me.maxCreatures} you’re allowed. No room for a baby.`);
  const a = reef.creatures.find((c) => c.id === id); if (!a) return;
  let b = null; const go = h('button', { class: 'go', type: 'button', disabled: true, onclick: async () => { const r = await doAct('breed', { a: id, b }, go); if (r) { sheet.close(); scene.toRock(r.pair[0]); toast(r.message); } } }, 'Pick someone');
  const others = reef.creatures.filter((c) => c !== a).sort((x, y) => !!x.noBreed - !!y.noBreed);
  const grid = h('div', { class: 'grid faces' }, others.map((c) => h('button', { class: 'opt', type: 'button', disabled: !!c.noBreed, 'aria-pressed': 'false', onclick: (e) => { b = c.id; for (const o of grid.children) o.setAttribute('aria-pressed', String(o === e.currentTarget)); go.disabled = false; go.textContent = 'Leave them to it'; } }, mini(c, 92), c.name, h('small', {}, NO_BREED[c.noBreed] ?? (mine(c) ? 'Yours' : playerName(c.owner))))));
  open(`A date for ${a.name}`, { body: [h('p', { class: 'small' }, 'In a day or so there may be a baby. It takes after one of them, and it’s yours to name.'), others.length ? grid : h('p', { class: 'type' }, 'There is nobody else. It has noticed.')], foot: go });
}
const newborn = () => reef.creatures.find((c) => mine(c) && c.unnamed);
function nameBaby(c) {
  const go = h('button', { class: 'go', type: 'button', onclick: async () => { const r = await doName(c.id, name.value, plaque.value, go); if (r) { sheet.close(); toast(r.message); if (newborn()) nameBaby(newborn()); } } }, 'Make it official');
  const count = h('span', { class: 'count' }), sync = () => { count.textContent = `${[...plaque.value].length} of ${LIMITS.plaque}`; go.disabled = !name.value.trim(); };
  const name = h('input', { type: 'text', maxLength: LIMITS.creatureName, value: c.name, autocomplete: 'off', oninput: () => sync() }), plaque = h('textarea', { rows: 3, maxLength: LIMITS.plaque, oninput: () => sync() });
  sync();
  open('It’s a something', { close: () => scene.focus(null), foot: go, body: [
    h('div', { class: 'pair' }, thumb(c.genes, 180)),
    h('p', { class: 'type' }, `${c.parents.join(' and ')} made this. It’s ${article(bodyOf(c.genes).noun)} ${bodyOf(c.genes).noun}. ${DIET[dietOf(c.genes)]}`),
    h('label', { class: 'field' }, 'Name', name), h('label', { class: 'field' }, 'Plaque', plaque, count),
    h('button', { class: 'link', type: 'button', onclick: () => { name.value = suggestName(); plaque.value = suggestPlaque(bodyOf(c.genes).noun); sync(); } }, 'Write both for me')] });
  scene.focus(c.id, cover());
}

// ---- Group events ------------------------------------------------------
const spell = (ms) => { const hrs = Math.max(1, Math.round(ms / 36e5)); return hrs < 48 ? plural(hrs, 'hour') : plural(Math.round(hrs / 24), 'day'); };
const EVENT = {
  storm: { title: 'Hurricane', left: (t) => `in ${t}`, text: 'You’re in the cone. When it hits, loose plants and decorations go, and possibly a few residents. The more you tie down as a group, the less you lose.', unit: 'tied down', buttons: [['', 'Tie something down']], full: 'Everything is tied down. Now you wait, smugly.' },
  bloom: { title: 'Algae bloom', left: (t) => `${t} left`, text: 'The water is going green and thick. The peaceful ones love it. Everyone else will start to feel it. Scrub it off together before it settles in.', unit: 'patches scrubbed', buttons: [['', 'Scrub']] },
  egg: { title: 'Mystery egg', left: (t) => `cold in ${t}`, text: 'Nobody laid it. It needs looking after, by several of you, before it goes cold. How it’s treated decides what comes out.', unit: 'turns taken', buttons: [['sit', 'Sit on it'], ['sing', 'Sing to it'], ['shake', 'Shake it']] },
};
// One box per turn needed, so "how much is left" is something you can see.
const steps = (e) => Array.from({ length: e.need }, (_, i) => h('i', { class: i < e.done ? 'on' : '' }));
function paintBanner() {
  const e = reef?.event, b = $('event'), ask = reef?.me?.ask, ch = reef?.story?.chapter, on = ask && (!e || store.get('reef.ask') !== ask.id) ? 'ask' : e ? 'event' : ch && !ch.doneAt ? 'story' : null;
  b.hidden = !on || !reef.me; if (b.hidden) return; b.dataset.on = on;
  const set = (title, side, ...marks) => { b.children[0].textContent = title; b.children[1].textContent = side; b.children[2].replaceChildren(...marks); };
  if (on === 'ask') { b.dataset.kind = 'ask'; const name = reef.creatures.find((c) => c.id === ask.c)?.name; set(`${name} needs a word`, ''); b.setAttribute('aria-label', `${name} needs a word with you. Open.`); return; }
  if (on === 'story') { const it = chapterOf(ch.kind); b.dataset.kind = 'story'; set(it.short, `${Math.floor(ch.done / ch.goal * 100)}%`, ...stagesOf(ch.stage)); b.setAttribute('aria-label', `${it.title}. ${ch.done} of ${ch.goal}. Open.`); return; }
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
    e.kind === 'egg' && h('div', { class: 'pair' }, itemThumb((c) => drawEgg(c, e.done / e.need), 104)),
    h('p', { class: 'type' }, k.text), h('div', { class: 'steps', role: 'progressbar', 'aria-label': k.unit, 'aria-valuemin': '0', 'aria-valuemax': String(e.need), 'aria-valuenow': String(e.done) }, steps(e)),
    facts(['So far', `${e.done} of ${e.need} ${k.unit}`], [e.kind === 'storm' ? 'Landfall' : 'Time', k.left(spell(e.endsAt - now()))], ['Helpers', e.helpers.length ? e.helpers.map((x) => `${playerName(x.id)}${x.n > 1 ? ` ×${x.n}` : ''}`).join(', ') : 'Nobody yet. It’s been noted.']),
    h('p', { class: 'small' }, stop ?? 'Each turn uses one of your daily actions. Two turns a day at most.'),
    !full && newsButton()] });
}
$('event').addEventListener('click', () => ({ ask: askSheet, story: chapterSheet })[$('event').dataset.on]?.() ?? ($('event').dataset.on === 'event' && eventSheet()));

// ---- Dilemmas ----------------------------------------------------------
function askSheet() {
  const { ask } = reef.me; if (!ask) return toast('It’s been settled without you. Check the log.');
  store.set('reef.ask', ask.id); paintBanner(); // seen: from here an event gets the space back, and the animal's own card still has it
  const [c, d] = [ask.c, ask.d].map((id) => reef.creatures.find((x) => x.id === id));
  open(ask.title, { cls: 'ask', body: [
    h('div', { class: 'pair' }, [c, d].filter(Boolean).map((x) => thumb(x.genes, d ? 130 : 170, { hat: x.hat }))),
    h('p', { class: 'type' }, ask.text),
    h('div', { class: 'choices' }, ask.choices.map((o) => { const b = h('button', { class: 'plain', type: 'button', onclick: async () => {
      const r = await doFree('answer', { id: ask.id, choice: o.id }, b); if (!r) return;
      const now = reef.creatures.find((x) => x.id === r.creature); thanks(r);
      open(ask.title, { cls: 'ask', body: [now && h('div', { class: 'pair' }, thumb(now.genes, 170, { hat: now.hat })), h('p', { class: 'type' }, r.message)], foot: h('button', { class: 'go', type: 'button', 'data-focus': true, onclick: () => { sheet.close(); if (now?.status === 'alive') scene.jolt(now.id); } }, 'So be it') });
    } }, h('b', {}, o.label), h('small', {}, o.hint)); return b; })),
    h('p', { class: 'small' }, `Free to answer. Leave it and ${c?.name ?? 'it'} decides alone, in ${spell(ask.endsAt - now())}.`)] });
}

// ---- Chapters ----------------------------------------------------------
const stagesOf = (n) => Array.from({ length: STAGES }, (_, i) => h('i', { class: i < n ? 'on' : '' }));
const landmarkArt = (id, px, stage = STAGES) => (id === 'calf' ? thumb(CALF, px) : itemThumb((c) => { c.scale(0.86, 0.86); LANDMARK_ART[id](c, stage); }, px));
const helpers = (by) => Object.entries(by).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${id === reef.me.id ? 'you' : playerName(id)} ${n}`).join(', ');
function chapterSheet() {
  const ch = reef.story.chapter; if (!ch) return; const it = chapterOf(ch.kind), done = !!ch.doneAt;
  open(it.title, { cls: 'chapter', body: [
    h('div', { class: 'pair' }, landmarkArt(it.id, 150)),
    h('p', { class: 'type' }, ch.stage ? it.stages[ch.stage - 1] : it.intro),
    h('div', { class: 'gauge', role: 'progressbar', 'aria-label': it.title, 'aria-valuemin': '0', 'aria-valuemax': String(ch.goal), 'aria-valuenow': String(ch.done) }, Array.from({ length: STAGES }, (_, i) => { const fill = h('i'); fill.style.width = `${Math.max(0, Math.min(1, ch.done / ch.goal * STAGES - i)) * 100}%`; return h('span', {}, fill); })),
    facts(['So far', `${ch.done} of ${ch.goal}`], !done && ['Time', `${spell(ch.endsAt - now())} left`], ['Helpers', Object.keys(ch.by).length ? helpers(ch.by) : 'Nobody yet. It’s waiting.'], [done ? 'Now' : 'If it’s finished', it.perk]),
    h('p', { class: 'small' }, done ? `Finished early. The next chapter starts in ${spell(ch.endsAt - now())}.` : `Anything anyone does counts. ${it.how} Settling a dilemma counts double.`),
    !done && newsButton()] });
}
const reached = (p) => (p.stage >= STAGES ? `Finished ${onDate(p.doneAt)}` : p.stage ? `Got to stage ${p.stage} of ${STAGES}` : 'Never really got going');
function recap(p, back) {
  const it = chapterOf(p.kind), { released, born, eaten, dead } = p.stats, best = Object.entries(p.by).sort((a, b) => b[1] - a[1])[0];
  const lines = [p.stage ? it.stages[p.stage - 1] : 'It was a nice idea.', `Meanwhile: ${plural(released, 'arrival')}, ${plural(born, 'birth')}, ${plural(dead, 'funeral')}${eaten ? `, ${eaten} of them inside a neighbor` : ''}.`, best && `Most helpful: ${playerName(best[0])}, with ${best[1]}. There is no prize. There is this sentence.`].filter(Boolean);
  open(it.title, { cls: 'chapter', body: [h('div', { class: 'pair' }, landmarkArt(it.id, 150, Math.max(1, p.stage))), h('p', { class: 'by' }, `${reached(p)}.`), ...lines.map((t) => h('p', { class: 'type' }, t)), facts(['Everyone', helpers(p.by) || 'Nobody'], p.stage >= STAGES && ['For good', it.perk]),
    h('button', { class: 'link', type: 'button', onclick: () => postcard('chapter', news({ view: scene.view(), title: it.title, date: reached(p), cast: it.id === 'calf' ? [{ genes: CALF }] : reef.creatures.filter((c) => c.status === 'alive').slice(0, 3), lines, note: location.host })) }, 'Send this to the group chat')],
  foot: h('button', { class: back ? 'plain' : 'go', type: 'button', 'data-focus': true, onclick: back ?? (() => { sheet.close(); greet(); }) }, back ? 'Back' : 'What’s next') });
}
function storySoFar() {
  const { chapter: ch, past, landmarks } = reef.story, row = (id, sub, go, dim) => h('li', {}, h('button', { type: 'button', onclick: go, disabled: !go }, h('span', { class: `mini${dim ? ' grave' : ' good'}` }, landmarkArt(id, 72)), h('span', {}, h('b', {}, chapterOf(id).title), sub)));
  const over = [...past].reverse(), left = CHAPTERS.filter((c) => c.id !== ch?.kind && (landmarks[c.id] ?? 0) < STAGES).length;
  return [
    !ch && !past.length && h('p', { class: 'type' }, 'The first chapter starts once the reef has been open a day.'),
    (ch || over.length > 0) && h('ul', { class: 'people' }, ch && row(ch.kind, ch.doneAt ? `Finished. Next one in ${spell(ch.endsAt - now())}.` : `Now. ${ch.done} of ${ch.goal}, ${spell(ch.endsAt - now())} left.`, chapterSheet), over.map((p) => row(p.kind, `${reached(p)}.`, () => recap(p, () => book('story')), !p.stage))),
    left > 0 && h('p', { class: 'small' }, `${plural(left, 'more chapter')} to come. Each one leaves something in the tank for good.`),
  ];
}
function landmark(id) {
  const ch = reef.story.chapter, stage = reef.story.landmarks[id] ?? 0, it = chapterOf(id);
  if (ch?.kind === id) return chapterSheet();
  toast(`${it.title}. ${stage ? it.stages[stage - 1] : it.intro}`, false, true);
}

// ---- Choosing an animal ------------------------------------------------
const EATS = [['grazer', 'Peaceful'], ['omnivore', 'Opportunists'], ['hunter', 'Hunters']];
/** The stretch of water behind the animal being chosen. */
function booth(w, ht, dpr) {
  const L = scene.palette(), bands = [0, 0.3, 0.6, 0.85].map((t) => mix(L.water[0], L.water[2], t)), c = h('canvas', { width: w, height: ht }), x = c.getContext('2d'), wave = (y, amp, seed, col) => { x.beginPath(); x.moveTo(0, ht); for (let i = 0; i <= 40; i++) x.lineTo(i / 40 * w, y * ht + Math.sin(i / 5 + seed * 2) * amp * dpr); x.lineTo(w, ht); x.fillStyle = col; x.fill(); };
  x.fillStyle = bands[0]; x.fillRect(0, 0, w, ht); wave(0.2, 5, 1, bands[1]); wave(0.47, 6, 2, bands[2]); wave(0.72, 5, 3, bands[3]);
  x.fillStyle = `rgba(${L.beam},.09)`; for (const a of [0.2, 0.62]) { x.beginPath(); x.moveTo(a * w, 0); x.lineTo((a + 0.16) * w, 0); x.lineTo((a + 0.02) * w, ht); x.lineTo((a - 0.26) * w, ht); x.fill(); }
  wave(0.86, 3, 4, L.sand[0]); wave(0.94, 2, 5, L.sand[1]);
  return c;
}
function maker() {
  if (outOfActions()) return;
  if (reef.me.creatures >= reef.me.maxCreatures) return toast(`You have ${reef.me.creatures} in there already. Wait for an opening. There will be one.`);
  if (!reef.me.releasesLeft) return toast('No more new arrivals today. Come back after midnight Eastern.');
  let draft; try { draft = JSON.parse(store.get('reef.draft')); } catch { /* fresh start */ }
  if (!validGenes(draft?.genes)) draft = { genes: randomGenes(), name: '', plaque: '' };
  let naming = false, raf = 0, img = null, back = null, drawn = '', boing = -1e4;
  const g = draft.genes, save = () => store.set('reef.draft', JSON.stringify(draft));
  const canvas = h('canvas', { role: 'img' }), stage = h('div', { class: 'stage' }, canvas);
  const about = h('div', { class: 'about' }), body = h('div', { class: 'body' }), foot = h('div', { class: 'foot' });
  const still = () => motion.matches;
  function frame(ms) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, ht = canvas.clientHeight;
    if (w && ht) {
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(ht * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(ht * dpr); drawn = ''; back = booth(canvas.width, canvas.height, dpr); }
      const scale = Math.min(canvas.height / 185, canvas.width / 300), key = JSON.stringify(g) + scale;
      if (key !== drawn) { img = sprite(g, scale); drawn = key; }
      const x = canvas.getContext('2d'), t = still() ? 0 : ms / 1000, move = bodyOf(g).move;
      x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(back, 0, 0); const j = still() ? 1 : Math.min(1, (ms - boing) / 420), spring = Math.sin(j * Math.PI * 3) * (1 - j) * 0.13;
      x.fillStyle = 'rgba(3,10,13,.35)'; x.beginPath(); x.ellipse(canvas.width / 2, canvas.height * 0.93, 46 * scale, 5 * scale, 0, 0, 7); x.fill();
      x.translate(canvas.width / 2, canvas.height / 2 + (move === 'crawl' ? 26 : 4) * scale); x.scale(1 + spring, 1 - spring);
      if (move === 'crawl') { x.translate(0, -Math.abs(Math.sin(t * 3)) * 2 * scale); x.drawImage(img, -img.width / 2, -img.height / 2); } else wave(x, img, img.width, img.height, { phase: t * 3, amp: still() ? 0 : (g.species === 'moray' ? 13 : 6) * scale, vertical: move === 'float', slices: 16 });
    }
    raf = still() ? 0 : requestAnimationFrame(frame);
  }
  const changed = () => {
    save(); boing = performance.now(); const kind = bodyOf(g); canvas.setAttribute('aria-label', kind.label);
    about.replaceChildren(h('b', {}, kind.label), h('div', { class: 'tones', role: 'group', 'aria-label': 'Coloring' }, kind.tones.map((t, i) => { const chip = h('i'); chip.style.background = `linear-gradient(135deg, ${t[0]} 50%, ${t[1]} 50%)`; return h('button', { type: 'button', 'aria-label': `Coloring ${i + 1}`, 'aria-pressed': String(i === g.tone), onclick: () => { g.tone = i; changed(); about.querySelector('[aria-pressed="true"]').focus({ preventScroll: true }); } }, chip); })), h('p', { class: 'small' }, `${DIET[kind.diet]} ${kind.fact}`));
    for (const b of body.querySelectorAll('[data-species]')) b.setAttribute('aria-pressed', String(b.dataset.species === g.species));
    if (still()) requestAnimationFrame(frame);
  };
  function paint() {
    if (naming) { paintNaming(); return; }
    about.hidden = false; body.scrollTop = 0;
    body.replaceChildren(...EATS.flatMap(([diet, title]) => [h('h3', { class: 'day' }, title), h('div', { class: 'grid' }, SPECIES.filter((x) => x.diet === diet).map((x) => h('button', { class: 'opt', type: 'button', 'data-species': x.id, 'aria-pressed': String(x.id === g.species), onclick: () => { Object.assign(g, randomGenes(), { species: x.id, tone: 0 }); changed(); } }, thumb({ species: x.id, tone: 0, length: 50, heft: 50 }, 78), h('span', {}, x.label, Object.keys(reef.guide.animals).length * 2 >= SPECIES.length && !reef.guide.animals[x.id] && h('small', { class: 'first' }, 'Never kept')))))]));
    foot.replaceChildren(h('button', { class: 'go', type: 'button', onclick: () => { naming = true; paint(); } }, 'Name it'));
    if (still()) requestAnimationFrame(frame);
  }
  function paintNaming() {
    const count = h('span', { class: 'count' }), go = h('button', { class: 'go', type: 'button', onclick: async () => {
      const r = await doAct('release', draft, go);
      if (r) { store.set('reef.draft', null); sheet.close(); scene.release(r.creature); toast(r.message); if (!Object.keys(reef.me.shellsHad).length) setTimeout(pointAtSand, 6000); }
    } }, 'Release it');
    const sync = () => { count.textContent = `${[...plaque.value].length} of ${LIMITS.plaque}`; go.disabled = !name.value.trim(); };
    const name = h('input', { type: 'text', maxLength: LIMITS.creatureName, value: draft.name, autocomplete: 'off', oninput: () => { draft.name = name.value; save(); sync(); } });
    const plaque = h('textarea', { rows: 3, maxLength: LIMITS.plaque, oninput: () => { draft.plaque = plaque.value; save(); sync(); } }, draft.plaque);
    body.replaceChildren(
      h('label', { class: 'field' }, 'Name', name), h('label', { class: 'field' }, 'Plaque', plaque, count),
      h('button', { class: 'link', type: 'button', onclick: () => { draft.name = name.value = suggestName(); draft.plaque = plaque.value = suggestPlaque(bodyOf(g).noun); save(); sync(); } }, 'Write both for me'));
    foot.replaceChildren(h('button', { class: 'plain', type: 'button', onclick: () => { naming = false; paint(); } }, 'Back'), go); about.hidden = true; sync();
  }
  open('New arrival', { cls: 'maker', close: () => cancelAnimationFrame(raf), body: [stage, about, body, foot] }); changed(); paint();
  if (!raf) raf = requestAnimationFrame(frame);
}

// ---- The view ----------------------------------------------------------
/** Same water, same animals, different windows. Only changes what's on this screen. */
function views() {
  const here = scene.view(), dots = Math.min(2, devicePixelRatio || 1), look = (id) => { const c = h('canvas', { width: 190 * dots, height: 112 * dots }); paintView(c.getContext('2d'), c.width, c.height, id, here.light); return c; };
  const choose = (p) => { store.set('reef.place', p.id); sheet.close(); scene.setPlace(p.id); toast(`${p.label}, ${p.where}. ${p.about}`); };
  open('Change the view', { cls: 'views', body: [
    h('p', { class: 'small' }, 'Everyone keeps their own. The animals and decorations stay the same.'),
    h('div', { class: 'grid' }, PLACES.map((p) => h('button', { class: 'opt', type: 'button', 'data-place': p.id, 'aria-pressed': String(p.id === here.place), 'data-focus': p.id === here.place, onclick: () => choose(p) }, look(p.id), h('span', {}, p.label, h('small', {}, p.where))))),
  ] });
}

// ---- Your page ---------------------------------------------------------
function myPage() {
  const linkButton = h('button', { class: 'plain', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(inviteLink()); linkButton.textContent = 'Copied'; } catch { linkButton.replaceWith(h('input', { type: 'text', readOnly: true, value: inviteLink(), 'aria-label': 'Invite link' })); } } }, 'Copy invite link');
  const soundText = () => (sound.on ? 'Sound is on' : 'Sound is off'), soundButton = h('button', { class: 'plain', type: 'button', role: 'switch', 'aria-checked': String(sound.on), onclick: () => { sound.set(!sound.on); soundButton.textContent = soundText(); soundButton.setAttribute('aria-checked', String(sound.on)); } }, soundText());
  let sure = false;
  const skip = (hrs, label) => h('button', { class: 'plain', type: 'button', onclick: async (e) => { e.target.disabled = true; try { await api.lab({ skipHours: hrs }); await enter(); if (!gone.length) sheet.close(); } catch (err) { trouble(err); } } }, label);
  open(reef.me.name, { body: [
    h('p', { class: 'type' }, `${plural(reef.me.actionsLeft, 'action')} left. ${reef.me.actionsLeft < reef.me.actionsPerDay ? 'Fresh set' : 'Resets'} at midnight Eastern, in ${untilReset()}.`),
    facts(['Animals', `${reef.me.creatures} of ${reef.me.maxCreatures}`], ['Reef so far', `${reef.totals.released} released, ${reef.totals.born ?? 0} born, ${reef.totals.eaten} eaten, ${reef.totals.dead - reef.totals.eaten} otherwise lost`], ['Water', reef.murk < 15 ? 'Spring clear' : reef.murk < 40 ? 'Lived in' : reef.murk < 60 ? 'Soupy. Plants would help.' : 'Harmful. Plant something.']),
    h('h3', { class: 'day' }, 'Free, every day'),
    facts(['Sand', sandText()], ['Bottle', reef.me.bottlesLeft ? 'One to send.' : 'Sent. Another tomorrow.']),
    h('div', { class: 'deeds' }, h('button', { class: 'plain', type: 'button', disabled: !reef.me.shells.length, onclick: () => { sheet.close(); scene.showShell(); } }, 'Look for shells'), h('button', { class: 'plain', type: 'button', disabled: !reef.me.bottlesLeft, onclick: () => writeBottle() }, 'Write a message')),
    h('div', { class: 'deeds' }, soundButton, linkButton, h('button', { class: 'plain', type: 'button', onclick: () => { setToken(null); store.set('reef.shown', null); gate.kept = { name: reef.me.name }; reef = null; gate('back'); } }, 'Sign out')),
    h('p', { class: 'small' }, 'On another device, open the invite link and use your name and PIN.'),
    reef.preview && h('h3', { class: 'day' }, 'Test tank controls'),
    reef.preview && h('p', { class: 'small' }, 'This is a practice tank, separate from the real one.'),
    reef.preview && h('div', { class: 'row' }, skip(24, 'Skip a day'), skip(72, '3 days'), skip(168, 'A week'), ...[['storm', 'Send a hurricane'], ['bloom', 'Grow algae'], ['egg', 'Leave an egg'], ['ask', 'Ask me something'], ['more', 'Help the chapter a lot'], ...CHAPTERS.map((c) => [`ch-${c.id}`, `Chapter: ${c.short.replace('The ', '')}`]), ...VISITORS.map((v) => [v.id, `Send a ${v.noun}`])].map(([k, t]) => h('button', { class: 'plain', type: 'button', onclick: async () => { try { await api.lab(k === 'ask' ? { ask: 'any' } : k === 'more' ? { chapter: 'more' } : k.startsWith('ch-') ? { chapter: k.slice(3) } : giantOf(k) ? { visitor: k } : { event: k }); await enter(); sheet.close(); if (k === 'ask') askSheet(); else if (k === 'more' || k.startsWith('ch-')) chapterSheet(); } catch (err) { trouble(err); } } }, t)), h('button', { class: 'plain', type: 'button', onclick: async (e) => { if (!sure) { sure = true; e.target.textContent = 'Really empty it?'; return; } try { await api.lab({ wipe: true }); store.set('reef.shown', null); setToken(null); reef = null; gate(); } catch (err) { trouble(err); } } }, 'Empty the tank'))] });
}

// ---- Buttons -----------------------------------------------------------
$('btn-me').addEventListener('click', myPage);
$('btn-view').addEventListener('click', views);
$('btn-book').addEventListener('click', () => book());
$('dock').addEventListener('click', (e) => {
  const what = e.target.closest('button')?.dataset.do; if (!what) return;
  stopPlacing();
  if (what === 'release') maker(); else if (outOfActions()) return; else if (what === 'feed') feed(); else decorate();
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

if (location.hostname === 'localhost') window.reefDebug = { scene, sound, get reef() { return reef; } };
// The manatee sign is painted once, so the lettering has to be here first.
const lettering = Promise.all(['700 40px "Barlow Condensed"', '500 20px "Barlow Condensed"'].map((f) => document.fonts.load(f))).catch(() => {});
Promise.race([lettering, new Promise((r) => setTimeout(r, 1500))]).then(() => { if (!readKey()) noKey(); else if (!signedIn()) gate(); else enter(); });
