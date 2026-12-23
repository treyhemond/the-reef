// The field guide. Used by the browser (to draw) and the server (to validate).
// Every resident is a real animal found in Florida, fresh or salt. To add one: an entry
// here, a drawing with the same id in art.js, and it shows up in the maker.
//   diet  - who it eats: grazer (nobody), omnivore (neighbors when desperate), hunter (neighbors)
//   move  - swim, float or crawl.  bulk - how big it is drawn next to the others
//   touch - what it does when petted.  tones - natural colorings: main, second, accent

export const SPECIES = [
  { id: 'manatee', label: 'Manatee', noun: 'manatee', move: 'swim', diet: 'grazer', bulk: 1.24, touch: 'roll', fact: 'Eats about a tenth of its weight in greens a day.', tones: [['#8f9aa0', '#b9c0bf', '#6f8f5a'], ['#a08c7c', '#cbb9a6', '#7f9a58'], ['#75858f', '#a7b4b8', '#567a5c']] },
  { id: 'greenturtle', label: 'Green sea turtle', noun: 'sea turtle', move: 'swim', diet: 'grazer', bulk: 1.1, touch: 'roll', fact: 'Named for the color of its fat. Nobody asked it.', tones: [['#7a7a3c', '#e2cf8d', '#4d5a2f'], ['#8a5f3a', '#ecd3a0', '#59402c'], ['#5f8052', '#dfdba4', '#37553e']] },
  { id: 'parrotfish', label: 'Stoplight parrotfish', noun: 'parrotfish', move: 'swim', diet: 'grazer', bulk: 0.95, touch: 'dart', fact: 'Eats coral rock and returns it as sand.', tones: [['#2fae95', '#ef7fa6', '#f4cf4d'], ['#b8433a', '#f2e6d4', '#7c5247'], ['#2c93b0', '#f08c6b', '#f4cf4d']] },
  { id: 'angelfish', label: 'Queen angelfish', noun: 'angelfish', move: 'swim', diet: 'grazer', bulk: 0.9, touch: 'dart', fact: 'Eats sponges that other fish find offensive.', tones: [['#3f8fd0', '#f6cf3f', '#1f4fa3'], ['#35a99b', '#f8b93c', '#1d5b8c'], ['#6c8fe0', '#ffe06a', '#33439b']] },
  { id: 'seahorse', label: 'Lined seahorse', noun: 'seahorse', move: 'float', diet: 'grazer', bulk: 0.8, touch: 'spin', fact: 'The father carries the eggs.', tones: [['#e0a13c', '#8a5a24', '#f6dc9a'], ['#c65f43', '#7a2f25', '#f0b896'], ['#8f8b83', '#4d4a48', '#d8d3c4']] },
  { id: 'jelly', label: 'Moon jelly', noun: 'jellyfish', move: 'float', diet: 'grazer', bulk: 0.95, touch: 'glow', fact: 'No brain, no heart, no bones. Doing fine.', tones: [['#b9d8ea', '#e58fc0', '#e9f4f8'], ['#d7c3ea', '#b77be0', '#f3ecfa'], ['#f0cfc6', '#f08f6f', '#fbeee8']] },
  { id: 'shrimp', label: 'Pink shrimp', noun: 'shrimp', move: 'swim', diet: 'grazer', bulk: 0.72, touch: 'dart', fact: 'Buries itself in sand all day. Relatable.', tones: [['#f3958c', '#fcd2c4', '#d95f5c'], ['#e8b08a', '#f9e0c6', '#b9734c'], ['#c9a3b4', '#efd7de', '#94607a']] },
  { id: 'horseshoe', label: 'Horseshoe crab', noun: 'horseshoe crab', move: 'crawl', diet: 'grazer', bulk: 0.95, touch: 'hop', fact: 'Not a crab. Closer to a spider. Older than dinosaurs.', tones: [['#8a6a3a', '#b8935a', '#54401f'], ['#6b5a4a', '#96836d', '#3d3129'], ['#5f6a40', '#8f9a62', '#363f24']] },
  { id: 'conch', label: 'Fighting conch', noun: 'conch', move: 'crawl', diet: 'grazer', bulk: 0.82, touch: 'hide', fact: 'Doesn’t crawl so much as lunge.', tones: [['#b8562f', '#f0a35a', '#7a3040'], ['#d08a45', '#f7cf94', '#8c4a2c'], ['#8c4030', '#e07f4f', '#55242e']] },
  { id: 'bluegill', label: 'Bluegill', noun: 'bluegill', move: 'swim', diet: 'omnivore', bulk: 0.85, touch: 'dart', fact: 'The dads guard the nest, badly but loudly.', tones: [['#5c7f86', '#e8893c', '#33525c'], ['#7f8f52', '#e6b03f', '#4a5a31'], ['#6b6aa0', '#e07a4a', '#3c3b6b']] },
  { id: 'stonecrab', label: 'Stone crab', noun: 'stone crab', move: 'crawl', diet: 'omnivore', bulk: 0.95, touch: 'hop', fact: 'Regrows its claws. It has had to.', tones: [['#a8553f', '#f0cfa8', '#c96f4d'], ['#8a6470', '#e6cfc4', '#a97a80'], ['#b9814a', '#f4dcae', '#d09a5c']] },
  { id: 'lobster', label: 'Spiny lobster', noun: 'lobster', move: 'crawl', diet: 'omnivore', bulk: 0.95, touch: 'hop', fact: 'No claws. Travels in long, single-file lines.', tones: [['#c25a34', '#f6dca0', '#7f3426'], ['#9a6a3a', '#f3e2b0', '#5e3c22'], ['#a8443f', '#f7c98a', '#5a2430']] },
  { id: 'stingray', label: 'Southern stingray', noun: 'stingray', move: 'swim', diet: 'omnivore', bulk: 1.05, touch: 'roll', fact: 'Buries itself and leaves the eyes out.', tones: [['#8a8060', '#cfc6a4', '#5c553e'], ['#6f7a82', '#c3cbd0', '#454e56'], ['#84604a', '#d8bda2', '#553a2c']] },
  { id: 'softshell', label: 'Florida softshell', noun: 'softshell turtle', move: 'swim', diet: 'omnivore', bulk: 0.95, touch: 'dart', fact: 'Takes some of its oxygen through its skin.', tones: [['#7d6b48', '#d9c79a', '#4b3e29'], ['#5e6a4a', '#d6d3a0', '#38422d'], ['#8c6242', '#ecc98e', '#533824']] },
  { id: 'burrfish', label: 'Striped burrfish', noun: 'burrfish', move: 'swim', diet: 'omnivore', bulk: 0.88, touch: 'puff', fact: 'Inflates when bothered. Often bothered.', tones: [['#d9b24a', '#6b4f22', '#f7ecc4'], ['#a8b05a', '#4f5a2a', '#f1f0c8'], ['#d99a5a', '#7a4526', '#fae3c4']] },
  { id: 'bonnethead', label: 'Bonnethead shark', noun: 'bonnethead', move: 'swim', diet: 'omnivore', bulk: 1.12, touch: 'dart', fact: 'The only shark known to digest its seagrass.', tones: [['#8b9aa0', '#e4e8e4', '#5d6d75'], ['#9a8f78', '#ece4cf', '#675d4a'], ['#6f8794', '#d9e4e6', '#445a68']] },
  { id: 'alligator', label: 'American alligator', noun: 'alligator', move: 'swim', diet: 'hunter', bulk: 1.2, touch: 'snap', fact: 'Florida has about 1.3 million. This is one.', tones: [['#56683f', '#d5cf9c', '#3a4a2e'], ['#4a5552', '#c9c8ac', '#2f3a39'], ['#746a3e', '#e2d6a0', '#4c4527']] },
  { id: 'bass', label: 'Largemouth bass', noun: 'bass', move: 'swim', diet: 'hunter', bulk: 1, touch: 'dart', fact: 'The state freshwater fish. It brings it up.', tones: [['#6f8f4a', '#e6e6bc', '#37502c'], ['#56785f', '#dfe8d2', '#2b463a'], ['#8f8f4a', '#f0e8b8', '#545228']] },
  { id: 'gar', label: 'Florida gar', noun: 'gar', move: 'swim', diet: 'hunter', bulk: 1.02, touch: 'snap', fact: 'Gulps air when the water isn’t good enough for it.', tones: [['#8f8a4e', '#eadfae', '#4a4526'], ['#6d7a52', '#dfe0b4', '#38422a'], ['#a07a44', '#f0d9a4', '#59411f']] },
  { id: 'goliath', label: 'Goliath grouper', noun: 'goliath grouper', move: 'swim', diet: 'hunter', bulk: 1.24, touch: 'puff', fact: 'Up to 800 pounds. Booms at visitors.', tones: [['#a08a4c', '#4e4224', '#dccb8c'], ['#7f7a66', '#3d392f', '#c9c3a8'], ['#94703e', '#472f1a', '#e0b97c']] },
  { id: 'moray', label: 'Green moray', noun: 'moray', move: 'swim', diet: 'hunter', bulk: 1.05, touch: 'snap', fact: 'Actually brown. The green is mucus.', tones: [['#7d9f3a', '#a9c456', '#566f26'], ['#5a8a4c', '#8cb86a', '#3a5f35'], ['#8f8f3c', '#c2bd5a', '#5f5c25']] },
  { id: 'lionfish', label: 'Red lionfish', noun: 'lionfish', move: 'swim', diet: 'hunter', bulk: 0.95, touch: 'dart', fact: 'Invasive. Came to Florida and never left.', tones: [['#f3e2cf', '#a5342c', '#d8694f'], ['#f0d8b8', '#7a3524', '#c27a4a'], ['#efe0dc', '#5c2f3c', '#a35a63']] },
  { id: 'octopus', label: 'Common octopus', noun: 'octopus', move: 'float', diet: 'hunter', bulk: 1.02, touch: 'ink', fact: 'Three hearts. None of them in it.', tones: [['#c9694a', '#f1b793', '#8a3a2e'], ['#a8775c', '#e6c8ac', '#6b4433'], ['#9a5f86', '#e0b3cc', '#5e3556']] },
  { id: 'dolphin', label: 'Bottlenose dolphin', noun: 'dolphin', move: 'swim', diet: 'hunter', bulk: 1.2, touch: 'flip', fact: 'Sleeps with half its brain at a time.', tones: [['#7f95a6', '#dfe7ea', '#566b7c'], ['#8f959c', '#ece9e6', '#646a72'], ['#66859a', '#d3e2e8', '#3f5c70']] },
];
export const TONES = 3;
const KNOWN = new Map(SPECIES.map((x) => [x.id, x]));

// Natural arrivals only: no kelp, which doesn't grow here.
export const PLANTS = [
  { id: 'grass', label: 'Eelgrass', some: 'some eelgrass', blurb: 'Manatee salad.' },
  { id: 'mangrove', label: 'Mangrove', some: 'a red mangrove', blurb: 'Mostly knees.' },
  { id: 'fan', label: 'Sea fan', some: 'a sea fan', blurb: 'Technically an animal. Don’t tell it.' },
  { id: 'sargassum', label: 'Sargassum', some: 'some sargassum', blurb: 'More is on the way. Always.' },
  { id: 'coontail', label: 'Coontail', some: 'some coontail', blurb: 'No raccoons included.' },
  { id: 'anemone', label: 'Giant anemone', some: 'a giant anemone', blurb: 'Soft, and wants you to know it.' },
];

export const DECOR = [
  { id: 'flamingo', label: 'Lawn flamingo', blurb: 'More common than the real ones.' },
  { id: 'cart', label: 'Shopping cart', blurb: 'Native to every canal in the state.' },
  { id: 'zone', label: 'Manatee zone sign', blurb: 'Slow speed. The manatees insist.' },
  { id: 'trap', label: 'Crab trap', blurb: 'Decorative, say the crabs, nervously.' },
  { id: 'orange', label: 'Giant orange', blurb: 'Used to sell juice. Now it broods.' },
  { id: 'lighthouse', label: 'Tiny lighthouse', blurb: 'Warns nobody.' },
  { id: 'cone', label: 'Traffic cone', blurb: 'From I-4. Still under construction.' },
  { id: 'flipflop', label: 'Lost flip-flop', blurb: 'Just the one.' },
  { id: 'anchor', label: 'Old anchor', blurb: 'Treasure Coast. No treasure.' },
  { id: 'chair', label: 'Lawn chair', blurb: 'Here before the hurricane. And after.' },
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

export const bodyOf = (g) => KNOWN.get(g.species) ?? SPECIES[0];
export const dietOf = (g) => bodyOf(g).diet;
export const toneOf = (g) => bodyOf(g).tones[g.tone] ?? bodyOf(g).tones[0];
export const article = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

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
  if (!g || typeof g !== 'object' || !KNOWN.has(g.species)) return null;
  if (!Number.isInteger(g.tone) || g.tone < 0 || g.tone >= TONES) return null;
  const out = { species: g.species, tone: g.tone };
  for (const k of ['length', 'heft']) {
    if (!Number.isFinite(g[k])) return null;
    out[k] = Math.max(0, Math.min(100, Math.round(g[k])));
  }
  return out;
}

/** Pass a diet to only get animals that eat that way. */
export function randomGenes(rnd = Math.random, diet) {
  const from = diet ? SPECIES.filter((x) => x.diet === diet) : SPECIES;
  return { species: from[Math.floor(rnd() * from.length)].id, tone: Math.floor(rnd() * TONES), length: Math.floor(rnd() * 101), heft: Math.floor(rnd() * 101) };
}

// ---- Before the reef was in Florida -----------------------------------
// Old residents were assembled from parts. Each becomes its nearest real relative.
const RELATIVE = { fish: 'bluegill', eel: 'moray', puffer: 'burrfish', ray: 'stingray', jelly: 'jelly', crab: 'stonecrab', shrimp: 'shrimp', seahorse: 'seahorse', boxfish: 'parrotfish', squid: 'octopus', snail: 'conch', grouper: 'goliath' };
const HAD_TEETH = ['fangs', 'grin'];
export function modernGenes(g) {
  if (g?.species) return g;
  const species = g?.body === 'fish' && HAD_TEETH.includes(g.mouth) ? 'bass' : RELATIVE[g?.body] ?? 'bluegill';
  return { species, tone: (g?.c1 ?? 0) % TONES, length: g?.length ?? 50, heft: g?.heft ?? 50 };
}
export const MODERN_KIND = {
  kelp: 'sargassum', fern: 'coontail', bulbs: 'mangrove',
  toaster: 'orange', gnome: 'flamingo', castle: 'lighthouse', toilet: 'cart', disco: 'trap', sign: 'zone', boot: 'flipflop',
};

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
