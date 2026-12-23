// The parts bin. Used by the browser (to draw) and the server (to validate).
// Add an entry here plus a drawing in art.js and it shows up in the maker.

export const PARTS = {
  body: [
    { id: 'fish', label: 'Standard fish', noun: 'fish', move: 'swim' },
    { id: 'eel', label: 'Regret noodle', noun: 'eel', move: 'swim' },
    { id: 'puffer', label: 'Orb', noun: 'puffer', move: 'swim' },
    { id: 'ray', label: 'Pancake', noun: 'ray', move: 'swim' },
    { id: 'jelly', label: 'Damp bell', noun: 'jelly', move: 'float' },
    { id: 'crab', label: 'Crab', noun: 'crab', move: 'crawl' },
    { id: 'shrimp', label: 'Comma', noun: 'shrimp', move: 'swim' },
    { id: 'seahorse', label: 'Upright', noun: 'seahorse', move: 'float' },
    { id: 'boxfish', label: 'Brick', noun: 'boxfish', move: 'swim' },
    { id: 'squid', label: 'Torpedo', noun: 'squid', move: 'swim' },
    { id: 'snail', label: 'Loaf', noun: 'snail', move: 'crawl' },
    { id: 'grouper', label: 'Slab', noun: 'grouper', move: 'swim' },
  ],
  pattern: [
    { id: 'plain', label: 'Plain' }, { id: 'stripes', label: 'Stripes' },
    { id: 'spots', label: 'Spots' }, { id: 'belly', label: 'Belly' },
    { id: 'saddle', label: 'Saddle' }, { id: 'freckles', label: 'Freckles' },
    { id: 'scales', label: 'Scales' }, { id: 'argyle', label: 'Argyle' },
    { id: 'pinstripe', label: 'Pinstripe' },
  ],
  tail: [
    { id: 'fan', label: 'Fan' }, { id: 'fork', label: 'Fork' },
    { id: 'ribbon', label: 'Ribbons' }, { id: 'paddle', label: 'Paddle' },
    { id: 'spike', label: 'Spike' }, { id: 'stub', label: 'Stub' },
    { id: 'propeller', label: 'Propeller' }, { id: 'none', label: 'Mislaid' },
  ],
  eyes: [
    { id: 'wide', label: 'Alarmed' }, { id: 'sleepy', label: 'Over it' },
    { id: 'googly', label: 'Googly' }, { id: 'angry', label: 'Aggrieved' },
    { id: 'cyclops', label: 'Just one' }, { id: 'stalk', label: 'Stalks' },
    { id: 'button', label: 'Button' }, { id: 'side', label: 'Side-eye' },
  ],
  mouth: [
    { id: 'smile', label: 'Smile', diet: 'grazer' }, { id: 'pout', label: 'Pout', diet: 'grazer' },
    { id: 'moustache', label: 'Moustache', diet: 'grazer' }, { id: 'beak', label: 'Beak', diet: 'omnivore' },
    { id: 'underbite', label: 'Underbite', diet: 'omnivore' }, { id: 'straw', label: 'Straw', diet: 'omnivore' },
    { id: 'fangs', label: 'Fangs', diet: 'hunter' }, { id: 'grin', label: 'Too many teeth', diet: 'hunter' },
  ],
  topper: [
    { id: 'none', label: 'Nothing' }, { id: 'sail', label: 'Sail' }, { id: 'spikes', label: 'Spikes' },
    { id: 'lantern', label: 'Lantern' }, { id: 'antlers', label: 'Antlers' }, { id: 'sprout', label: 'Sprout' },
    { id: 'mohawk', label: 'Mohawk' }, { id: 'antennae', label: 'Antennae' }, { id: 'crown', label: 'Crown' },
    { id: 'chimney', label: 'Chimney' },
  ],
  sides: [
    { id: 'fins', label: 'Fins' }, { id: 'wings', label: 'Wings' }, { id: 'legs', label: 'Legs' },
    { id: 'tentacles', label: 'Tentacles' }, { id: 'arms', label: 'Little arms' },
    { id: 'feathers', label: 'Feathers' }, { id: 'oars', label: 'Oars' }, { id: 'none', label: 'Nothing' },
  ],
};

export const PART_KEYS = Object.keys(PARTS);

export const COLORS = [
  '#e8553d', '#f28f3b', '#f2c14e', '#d8dc6a', '#8fb94b', '#3f8f5f', '#2fa39a', '#7fd1c7',
  '#4f7fc4', '#8a6fd1', '#c45fa8', '#f49ab0', '#f6e7c1', '#b08968', '#6b4a5e', '#d9d4e6',
];

export const PLANTS = [
  { id: 'kelp', label: 'Kelp', some: 'some kelp', blurb: 'Tall. Judgmental.' },
  { id: 'fern', label: 'Sea fern', some: 'a sea fern', blurb: 'Frilly, for the frilly.' },
  { id: 'bulbs', label: 'Bulb weed', some: 'some bulb weed', blurb: 'Makes a noise if you listen. Don’t.' },
  { id: 'fan', label: 'Fan coral', some: 'some fan coral', blurb: 'Technically an animal. Don’t tell it.' },
  { id: 'grass', label: 'Eelgrass', some: 'some eelgrass', blurb: 'No eels included.' },
  { id: 'anemone', label: 'Anemone', some: 'an anemone', blurb: 'Soft, and wants you to know it.' },
];

export const DECOR = [
  { id: 'toaster', label: 'Toaster', blurb: 'Unplugged, probably.' },
  { id: 'gnome', label: 'Garden gnome', blurb: 'Far from home.' },
  { id: 'castle', label: 'Tiny castle', blurb: 'Damp, period features.' },
  { id: 'cone', label: 'Traffic cone', blurb: 'Slows nobody down.' },
  { id: 'toilet', label: 'Toilet', blurb: 'Full circle.' },
  { id: 'disco', label: 'Disco ball', blurb: 'For morale.' },
  { id: 'sign', label: 'No fishing sign', blurb: 'Unenforced.' },
  { id: 'boot', label: 'Old boot', blurb: 'Just the one.' },
  { id: 'anchor', label: 'Anchor', blurb: 'Holding nothing.' },
  { id: 'chair', label: 'Lawn chair', blurb: 'Occupied by algae.' },
];

// Turns up by itself, can't be chosen.
export const EXTRA_DECOR = [{ id: 'stone', label: 'Cold egg', blurb: 'It was a rock. Probably.' }];

export const MISCHIEF = [
  { id: 'glass', label: 'Tap the glass', blurb: 'Stresses it out. It might bolt.', harmful: true },
  { id: 'lunch', label: 'Steal its lunch', blurb: 'Hungrier, and it knows.', harmful: true },
  { id: 'rumour', label: 'Start a rumor', blurb: 'A day of being shunned. Eats last.', harmful: true },
  { id: 'hat', label: 'Apply a hat', blurb: 'Three days. Harmless. Humiliating.', harmful: false },
];

export const LIMITS = { playerName: 16, creatureName: 20, plaque: 140 };

export const bodyOf = (g) => PARTS.body.find((b) => b.id === g.body) || PARTS.body[0];
export const dietOf = (g) => (PARTS.mouth.find((m) => m.id === g.mouth) || PARTS.mouth[0]).diet;

// Player-typed text: strip control, zero-width and direction-flipping characters,
// squash whitespace, cap by visible character. Rendering must still never use innerHTML.
export function cleanText(value, max) {
  const s = String(value ?? '')
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cs}\p{Co}\p{Cn}\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu, ' ')
    .replace(/(\p{M})\p{M}{2,}/gu, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return [...s].slice(0, max).join('').trim();
}

export function validGenes(g) {
  if (!g || typeof g !== 'object') return null;
  const out = {};
  for (const k of PART_KEYS) {
    if (!PARTS[k].some((p) => p.id === g[k])) return null;
    out[k] = g[k];
  }
  for (const k of ['c1', 'c2', 'c3']) {
    if (!Number.isInteger(g[k]) || g[k] < 0 || g[k] >= COLORS.length) return null;
    out[k] = g[k];
  }
  for (const k of ['length', 'heft']) {
    if (!Number.isFinite(g[k])) return null;
    out[k] = Math.max(0, Math.min(100, Math.round(g[k])));
  }
  return out;
}

export function randomGenes(rnd = Math.random) {
  const g = {};
  for (const k of PART_KEYS) g[k] = PARTS[k][Math.floor(rnd() * PARTS[k].length)].id;
  g.c1 = Math.floor(rnd() * COLORS.length);
  do g.c2 = Math.floor(rnd() * COLORS.length); while (g.c2 === g.c1);
  do g.c3 = Math.floor(rnd() * COLORS.length); while (g.c3 === g.c1);
  g.length = Math.floor(rnd() * 101);
  g.heft = Math.floor(rnd() * 101);
  return g;
}

const DAY = 86400000;
export function ageText(bornAt, now) {
  const h = Math.max(0, (now - bornAt) / 3600000);
  if (h < 1) return 'minutes old';
  if (h < 24) return `${Math.floor(h)} hour${h >= 2 ? 's' : ''}`;
  const d = Math.floor((now - bornAt) / DAY);
  return `${d} day${d === 1 ? '' : 's'}`;
}

// Condition, worst news first. Shared so the card and the alarms agree.
export function conditionOf(c) {
  if (c.status === 'missing') return { mood: 'missing', text: 'Missing. Not entirely missed.' };
  if (c.health < 25) return { mood: 'dire', text: 'Circling the drain. There is no drain.' };
  if (c.hunger >= 85) return { mood: 'dire', text: 'Starving, and naming names.' };
  if (c.health < 55) return { mood: 'poor', text: 'Unwell. Being brave about it, loudly.' };
  if (c.stress >= 50) return { mood: 'poor', text: 'Rattled. Don’t tap anything.' };
  if (c.hunger >= 60) return { mood: 'hungry', text: 'Hungry. Eyeing the others.' };
  if (c.stress >= 25) return { mood: 'ok', text: 'A bit jumpy.' };
  if (c.hunger >= 40) return { mood: 'ok', text: 'Peckish. Coping.' };
  if (c.hunger < 15) return { mood: 'good', text: 'Stuffed. Useless until Thursday.' };
  return { mood: 'good', text: 'Fine. Suspiciously fine.' };
}

export function stageOf(c, now) {
  if (c.elder) return 'elderly';
  if (c.size < 0.7) return 'juvenile';
  if (c.size < 0.97) return 'adolescent';
  return c.size > 1.15 ? 'enormous' : 'grown';
}
