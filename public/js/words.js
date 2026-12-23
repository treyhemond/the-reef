// Browser-side wit: suggested names and plaques for people staring at an empty box.
import { PARTS } from './shared/parts.js';
export const NAMES = ['Gerald', 'Mr. Damp', 'Brenda', 'Soup', 'Moist Carl', 'Deborah', 'Lump', 'Regional Manager', 'Tax Season', 'Gravel', 'Linda', 'The Accountant', 'Biscuit', 'Uncle Fog', 'Reply All', 'Kevin Again', 'Wet Greg', 'Pudding', 'Dr. Gills', 'Susan', 'Low Battery', 'Turnip', 'Big Philip', 'Leftovers', 'Craig', 'Unit 4', 'Mother', 'Beef', 'Half Price', 'Norm', 'Clam Adjacent', 'Janet', 'Oops', 'Sir', 'Dental Plan', 'Kyle', 'Ankle', 'Ominous Todd', 'Barb', 'Terms Apply'];
const PLAQUES = [
  'Discovered behind a filter in 1987. Nobody claimed it.', 'Feeds mainly on attention.', 'Do not make eye contact. It counts.',
  'The {topper} is ornamental. So is the {noun}.', 'Believed extinct until it wandered in and asked about lunch.', 'Lives up to forty years, most of them on purpose.',
  'Donated anonymously, and we understand why.', 'Hunts by looking disappointed until something gives up.', 'Native to a parking garage in Tampa.',
  'This specimen has been asked to leave three other aquariums.', 'Its call resembles a chair being moved upstairs.', 'Mates for life, or would, if asked.',
  'Can remember a grudge for nine seconds, repeatedly.', 'Scientists agree that this is a {noun}. They were tired.', 'Please do not tap the glass. It taps back.',
  'Largely decorative. Partly venomous. We’re still working out which part.', 'Has one natural predator: consequences.', 'On loan. The lender has stopped returning our calls.',
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const suggestName = () => pick(NAMES);
export function suggestPlaque(genes, noun) {
  const topper = genes.topper === 'none' ? 'tail' : PARTS.topper.find((t) => t.id === genes.topper).label.toLowerCase();
  return pick(PLAQUES).replace('{topper}', topper).replace('{noun}', noun);
}
