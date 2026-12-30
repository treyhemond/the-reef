// Personalities, and the chapters the whole reef works through together.
// Used by the browser (to show) and the server (to decide). What traits do is in game/balance.mjs.

export const TRAITS = [
  { id: 'greedy', label: 'Greedy', blurb: 'Gets hungry sooner. Grows faster.' },
  { id: 'clingy', label: 'Clingy', blurb: 'Calm with a friend. Not without one.' },
  { id: 'escape', label: 'Escape artist', blurb: 'Goes missing more. Nearly always comes back.' },
  { id: 'thief', label: 'Light-fingered', blurb: 'Hungry less often. Won’t say why.' },
  { id: 'grumpy', label: 'Grumpy', blurb: 'Quick to take against people.' },
  { id: 'dramatic', label: 'Dramatic', blurb: 'Takes a long time to calm down.' },
  { id: 'brave', label: 'Fearless', blurb: 'Calms down fast. Harder to eat.' },
  { id: 'gentle', label: 'Soft-hearted', blurb: 'Makes friends easily. Slow to bite.' },
];
export const traitOf = (id) => TRAITS.find((x) => x.id === id);

// `months` is when it really happens in Florida. `triple` is what counts three times over.
// `at` is where the change shows in the tank: one list of [x, z] for each stage reached.
export const CHAPTERS = [
  { id: 'calf', title: 'The orphan calf', short: 'The calf', months: [12, 1, 2], triple: ['feed'], how: 'Feeding counts triple.',
    intro: 'A manatee calf has turned up at the warm end of the tank, without a mother. It’s small, it’s gray, and it needs feeding.',
    stages: ['The calf has put on weight and discovered it can roll over.', 'The calf is eating greens now, and leaning on people.', 'The calf is strong enough to go. It looked at the gap in the rocks, then came back. It lives here now.'],
    perk: 'Everybody calms down a little faster with it around.', at: [[], [], []] },
  { id: 'oysters', title: 'The oyster bar', short: 'The oyster bar', months: [2, 3], triple: ['dig'], how: 'Shells you dig up count, which they don’t otherwise.',
    intro: 'Young oysters need old shells to settle on. This is a real thing people do, and it’s also an excuse to dig.',
    stages: ['The first young oysters have settled. They have no plans to move.', 'The bar is spreading. The water around it is noticeably clearer.', 'The oyster bar is finished. It’s alive, it’s sharp, and it will be here after everyone.'],
    perk: 'The water cleans itself a little.', at: [[[0.2, 0.1]], [[0.27, 0.04]], [[0.14, 0.05]]] },
  { id: 'seagrass', title: 'The seagrass comes back', short: 'The seagrass', months: [3, 4], triple: ['plant'], how: 'Planting counts triple.',
    intro: 'There used to be a meadow here. There’s a photograph. It could be put back, one patch at a time.',
    stages: ['The first patch of seagrass has taken.', 'The patches are starting to join up. Something is already hiding in them.', 'The meadow is back. It looks like it was never gone, which is the point.'],
    perk: 'There’s a bit more to eat for the peaceful ones.', at: [[[0.36, 0.06], [0.41, 0.02]], [[0.46, 0.07], [0.51, 0.03]], [[0.56, 0.06], [0.61, 0.02], [0.31, 0.03]]] },
  { id: 'coral', title: 'The coral nursery', short: 'The coral', months: [4, 5, 11], triple: ['decorate'], how: 'Decorating counts triple.',
    intro: 'Broken coral grows back if somebody ties it to something and leaves it alone. The reef can manage the first part.',
    stages: ['The first staghorn pieces are holding on.', 'The coral has branched. It has more plans than anyone here.', 'The nursery has become a reef. A small one, on a reef. Nobody mention it.'],
    perk: 'More places to hide from the hunters.', at: [[[0.7, 0.08]], [[0.75, 0.03]], [[0.655, 0.02]]] },
  { id: 'turtles', title: 'Turtle season', short: 'The turtle nest', months: [6, 7, 8], triple: ['plant', 'help'], how: 'Planting and helping out count triple.',
    intro: 'Something came up in the night, dug a hole, filled it with eggs and left. It needs shade, quiet and about two months. It has one.',
    stages: ['The nest is marked off. The sign asks for quiet. The sign is optimistic.', 'The sand moved. Everyone saw it. Nobody breathed.', 'They hatched. Most of them went to sea. A few took a look at the sea and stayed.'],
    perk: 'Giants pass through more often.', at: [[[0.835, 0.08]], [[0.835, 0.08]], [[0.835, 0.08]]] },
  { id: 'marker', title: 'The channel marker', short: 'The marker', months: [9, 10, 11], triple: ['release', 'help'], how: 'New arrivals and helping out count triple.',
    intro: 'The last storm took the channel marker, and people have been getting lost. Putting it back is a job for everyone.',
    stages: ['The piling is in. It’s nearly straight.', 'The sign is up. It says 7. Nobody knows about the other six.', 'The light is on, and a pelican has moved in. The marker is officially open.'],
    perk: 'The missing find their way home more often.', at: [[[0.94, 0.03]], [[0.94, 0.03]], [[0.94, 0.03]]] },
];
export const chapterOf = (id) => CHAPTERS.find((x) => x.id === id);
export const STAGES = 3;
