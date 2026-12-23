// Browser-side wit: suggested names and plaques for people staring at an empty box.
export const NAMES = ['Gerald', 'Boca Brenda', 'Swamp Donna', 'Early Bird', 'Moist Carl', 'Condo Fee', 'Kissimmee Steve', 'Regional Manager', 'Snowbird', 'Key Lime', 'Linda', 'I-4 Eric', 'Humidity', 'Uncle Fog', 'Two-Lane Dwayne', 'Pub Sub', 'Wet Greg', 'Miss Daytona', 'Dr. Gills', 'Susan', 'Low Tide', 'HOA', 'Big Philip', 'Leftovers', 'Gulf Craig', 'Category 2', 'Mother', 'Sunburn', 'Half Price', 'Norm', 'Toll Road', 'Janet', 'Oops', 'Sir', 'Timeshare', 'Kyle', 'Ocala Todd', 'Barb', 'Terms Apply', 'Citrus Rick'];
const PLAQUES = [
  'Discovered in a retention pond in 1987. Nobody claimed it.', 'Feeds mainly on attention.', 'Do not make eye contact. It counts.',
  'Moved here for the weather. Complains about the weather.', 'Believed extinct until it wandered in and asked about lunch.', 'Has never once used a turn signal.',
  'Donated anonymously, and we understand why.', 'Hunts by looking disappointed until something gives up.', 'Native to a parking garage in Tampa.',
  'This specimen has been asked to leave three other aquariums.', 'Its call resembles an airboat being moved upstairs.', 'Mates for life, or would, if asked.',
  'Can remember a grudge until roughly Gainesville.', 'Scientists agree that this is {a} {noun}. They were tired.', 'Please do not tap the glass. It taps back.',
  'Found in a swimming pool. It had a towel.', 'Has one natural predator: consequences.', 'On loan. The lender has stopped returning our calls.',
  'Featured in one news story. The headline was unkind.', 'Rode out the last hurricane and will tell you about it.',
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const suggestName = () => pick(NAMES);
export const suggestPlaque = (noun) => pick(PLAQUES).replace('{a}', /^[aeiou]/i.test(noun) ? 'an' : 'a').replace('{noun}', noun);
