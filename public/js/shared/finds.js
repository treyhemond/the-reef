// Things you can't release, only come across: animals too big to stay, and what's buried in
// the sand. Used by the browser (to draw) and the server (to decide). All of it is real Florida.
//   months - when it's really around, 1 to 12.  long - how long it is drawn; a big resident is about 200

export const VISITORS = [
  { id: 'rightwhale', label: 'North Atlantic right whale', noun: 'right whale', months: [12, 1, 2, 3], when: 'Winter', long: 640, fact: 'Comes to north Florida in winter to have its calves. Fewer than 400 are left.' },
  { id: 'sailfish', label: 'Sailfish', noun: 'sailfish', months: [11, 12, 1, 2, 3], when: 'Winter', long: 380, fact: 'Winters off Stuart, which has made it the town’s whole personality.' },
  { id: 'sawfish', label: 'Smalltooth sawfish', noun: 'sawfish', months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], when: 'All year', long: 430, fact: 'Endangered, and lives in Florida all year. The saw is attached. It’s a ray, not a shark.' },
  { id: 'manta', label: 'Manta ray', noun: 'manta ray', months: [3, 4, 5], when: 'Spring', long: 440, fact: 'Gathers off central Florida every spring. So does everyone.' },
  { id: 'leatherback', label: 'Leatherback', noun: 'leatherback', months: [3, 4, 5, 6, 7], when: 'Spring, summer', long: 360, fact: 'The largest sea turtle there is. The shell is rubbery, so be polite.' },
  { id: 'whaleshark', label: 'Whale shark', noun: 'whale shark', months: [6, 7, 8, 9, 10], when: 'Summer, fall', long: 620, fact: 'The biggest fish there is. Eats plankton and fish eggs. You’re safe.' },
];

// `odds` are relative: a coquina turns up about ten times as often as a junonia.
export const SHELLS = [
  { id: 'coquina', label: 'Coquina', a: 'a coquina', odds: 22, fact: 'Small, common and in every color. Some beaches are mostly this.' },
  { id: 'olive', label: 'Lettered olive', a: 'a lettered olive', odds: 16, fact: 'Covered in writing. None of it is letters.' },
  { id: 'scallop', label: 'Calico scallop', a: 'a calico scallop', odds: 16, fact: 'Used to have dozens of little blue eyes. It saw you coming.' },
  { id: 'whelk', label: 'Lightning whelk', a: 'a lightning whelk', odds: 12, fact: 'Opens on the left. Nearly every other shell opens on the right.' },
  { id: 'dollar', label: 'Sand dollar', a: 'a sand dollar', odds: 10, fact: 'A flat sea urchin. Not accepted at Publix.' },
  { id: 'glass', label: 'Sea glass', a: 'some sea glass', odds: 10, fact: 'Formerly a bottle. It has worked on itself.' },
  { id: 'tulip', label: 'Banded tulip', a: 'a banded tulip', odds: 8, fact: 'Lived by eating other snails. Lovely stripes, though.' },
  { id: 'tooth', label: 'Fossil shark tooth', a: 'a fossil shark tooth', odds: 6, fact: 'Venice Beach is full of these. The shark is millions of years past needing it.' },
  { id: 'junonia', label: 'Junonia', a: 'a junonia', odds: 2.2, fact: 'The rare one. People in Sanibel will want to see it, and then hold it.' },
  { id: 'coin', label: 'Spanish silver', a: 'a Spanish silver coin', odds: 1.6, fact: 'From the Treasure Coast. A whole fleet lost its change there in a 1715 hurricane.' },
];

// Decorations nobody can place until the group has filled in enough of the field guide.
export const PRIZES = [
  { id: 'airboat', label: 'Airboat', blurb: 'Loud, even parked.', animals: 8 },
  { id: 'tiki', label: 'Tiki bar', blurb: 'Open late. It’s five o’clock underwater.', animals: 16 },
  { id: 'rocket', label: 'Retired rocket', blurb: 'From the Cape. It went up once and has mentioned it since.', animals: 24 },
  { id: 'chest', label: 'Treasure chest', blurb: 'Full of shells. You were there.', shells: SHELLS.length },
];
export const unlocked = (prize, animals, shells) => (prize.animals ? animals >= prize.animals : shells >= prize.shells);

export const BOTTLE_MAX = 140;
