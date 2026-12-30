// Every number worth arguing about lives here. Change one, run `npm run balance`
// to see what it does to a month of reef, then `npm test`.
// Unless noted: meters run 0-100, rates are per hour.

export const BALANCE = {
  // ---- Visits ----------------------------------------------------------
  actionsPerDay: 4,          // per player, resets at midnight Eastern
  releasesPerDay: 1,         // of those, how many can be new creatures
  firstDayReleases: 2,       // a head start on the day you join
  mischiefPerDay: 1,         // of those, how many can be unkind
  maxPlayers: 24,
  maxCreaturesPerPlayer: 5,  // living or missing
  maxCreatures: 40,          // whole reef

  // ---- Hunger ----------------------------------------------------------
  startHunger: 20,
  hungerPerHour: 1.0,        // times each creature's own metabolism (0.8-1.25)
  starvingAt: 85,            // health drops above this
  starveDamage: 0.9,
  healPerHour: 0.8,          // when fed below healBelowHunger and water is ok
  healBelowHunger: 60,
  planktonPerHour: 2.5,      // free food in the water, shared by non-hunters
  plantFoodPerHour: 0.35,    // extra per healthy plant
  grazeAbove: 50,            // creatures only bother grazing when this hungry

  // ---- Feeding ---------------------------------------------------------
  feedPortions: 12,          // mouths one scoop can fill, hungriest first
  feedPerPortion: 35,
  refusesBelow: 15,          // too full to eat
  murkPerLeftover: 1.2,
  murkPerFeedMax: 4,         // one scoop can't foul the water more than this
  murkFromFeedCap: 50,       // and feeding alone can't push murk past this

  // ---- Water -----------------------------------------------------------
  murkPerHour: 0.3,
  murkPerPlantPerHour: -0.05,
  murkPerBody: 3,
  murkMax: 80,
  murkHurtsAt: 60,
  murkDamage: 0.12,

  // ---- Growing up ------------------------------------------------------
  startSize: 0.5,
  adultSize: 1.0,
  growPerHour: 0.0045,       // about 5 days to adult, only while fed
  maxSize: 1.35,
  sizePerMeal: 0.06,         // a hunter's bonus for eating a neighbour
  lifespanDays: [21, 45],

  // ---- Eating each other -----------------------------------------------
  graceHours: 24,            // new arrivals can't be eaten or picked on
  huntAboveHunger: 35,
  omnivoreHuntsAbove: 70,    // omnivores only when desperate
  huntChance: 0.045,         // per hunter per hour at full hunger
  preySizeRatio: 0.85,       // prey must be smaller than hunter x this
  huntCooldownHours: 44,     // reef-wide gap between meals of this kind
  mealHunger: 60,
  shelterPerDecor: 0.05,     // each decoration cuts hunting this much...
  shelterMax: 0.5,           // ...up to this

  // ---- Going missing ---------------------------------------------------
  missingChance: 0.0016,
  missingMaxAtOnce: 3,
  missingHours: [8, 60],
  returnChance: 0.82,

  // ---- Breeding ---------------------------------------------------------
  breedsPerDay: 1,           // per player, and it costs an action
  breedMinSize: 0.95,        // grown-ups only
  breedMaxHunger: 60,
  breedRestDays: 4,          // per parent
  nestHours: [14, 34],       // how long they're behind the rock
  breedFailChance: 0.15,
  twinChance: 0.08,
  mutationChance: 0.08,      // a coloring neither parent has
  oddBabyChance: 0.12,       // comes out as another animal entirely

  // ---- Friends and grudges ---------------------------------------------
  friendChance: 0.02,        // per hour, reef-wide: two of them hit it off
  friendShare: 0.6,          // no more than this share of the reef paired up
  friendCalm: 0.5,           // extra calm per hour with a friend around
  betrayAbove: 92,           // hunger at which a friend starts to look like food
  griefStress: 25,           // when a friend dies
  grudgeChance: 0.012,       // per hour, reef-wide: one takes against another
  grudgeDays: 12,            // then it forgets why
  grudgeFirst: 0.75,         // chance a hunter goes for the one it hates, if it's on the menu
  spatChance: 0.02,
  spatStress: 6,
  recordGapHours: 12,        // at most one record in the log this often

  // ---- Group events ----------------------------------------------------
  helpsPerDay: 2,            // per player, each costs an action
  eventGapHours: 84,         // quiet time after one ends...
  eventChance: 0.025,        // ...then this chance per hour
  eventNeedsVisitWithinHours: 48, // nothing starts in an abandoned reef
  eventNeedBase: 1,          // help needed = base + this many per recently active player
  eventNeedPerPlayer: 1.3,
  eventNeedMax: 9,
  eventActiveDays: 3,        // who counts as recently active. If people drift off, the need comes down
  stormWarningHours: 36,
  stormPrepMax: 0.9,         // full prep removes this share of the damage
  stormPlantLoss: 0.45,
  stormDecorLoss: 0.35,
  stormBlownAway: 0.6,       // two rolls at this, unprepared
  stormStress: 30,
  stormRinse: 25,            // the upside: cleaner water
  stormGift: 0.6,            // something washes up
  bloomHours: 96,
  bloomMurkPerHour: 0.9,
  bloomMurkCap: 72,
  bloomGrazing: 0.5,         // grazers love it
  bloomScrub: 9,
  bloomBonusHealth: 12,
  eggHours: 96,
  maxEveryones: 3,           // communal creatures at once

  // ---- A new player's first week ---------------------------------------
  firstWeekDays: 7,          // after this it's left to chance, like everything else
  firstScareHours: 24,       // from here on, one of theirs goes missing...
  firstScareAway: [8, 20],   // ...for this long, and always comes back
  firstGroupHours: 30,       // from here on, a group event if they haven't seen one...
  firstGroupGapHours: 24,    // ...at least this long after the last...
  firstGroupVisitWithinHours: 24, // ...and only if somebody has been in this recently, so never for one visit and gone

  // ---- Personalities ---------------------------------------------------
  // Multipliers. Anything not listed is 1.
  traits: {
    greedy: { hunger: 1.12, growth: 1.3 },
    clingy: { friendCalm: 2.5, calm: 0.7 },
    escape: { missing: 2.5 },
    thief: { hunger: 0.92 },
    grumpy: {},                // picked more often for grudges, see traitLean
    dramatic: { calm: 0.6 },
    brave: { calm: 1.8, prey: 0.5 },   // prey: chance of ending up on the menu at all
    gentle: { bite: 15 },      // added to the hunger it hunts at. Also leans towards friendships
  },
  traitInherit: 0.6,
  traitLean: 0.5,
  escapeReturns: 0.96,         // the escape artist's version of returnChance

  // ---- Dilemmas --------------------------------------------------------
  askFirstHours: 20,           // after joining
  askGapHours: 44,             // after the last one...
  askChance: 0.08,             // ...then this chance per hour
  askActiveDays: 3,            // only for people who are around
  askHours: 72,                // to answer, before it decides for itself
  askMinAgeHours: 12,
  askNoRepeat: 4,              // the last few don't come up again
  askAway: [10, 30],
  deedsKept: 3,

  // ---- Chapters ---------------------------------------------------------
  chapterAfterHours: 24,       // a new reef gets a day to itself first
  chapterMinDays: 20,          // with less of the month left than this, it runs through the next one too
  chapterRestDays: 7,          // finish early and the next one starts this soon
  chapterActiveDays: 14,
  chapterBase: 15,             // goal = base + this much per recently active player
  chapterPerPlayer: 30,
  chapterMin: 40,
  chapterMax: 330,
  chapterAnswer: 2,            // for settling a dilemma. Actions are worth 1, or 3 if they're what's needed
  perks: { plankton: 0.6, murk: -0.1, shelter: 0.1, visitors: 1.5, returns: 0.1, calm: 0.2 },

  // ---- Free things, no action needed -----------------------------------
  shellsPerDay: 3,           // buried for each player, new at midnight Eastern
  bottlesPerDay: 1,
  bottleDays: 3,             // then it washes away
  maxBottles: 8,

  // ---- Giants passing through ------------------------------------------
  visitorHours: 36,          // long enough that a daily visitor can't miss it
  visitorGapHours: 72,       // quiet time after one leaves...
  visitorChance: 0.02,       // ...then this chance per hour

  // ---- Mischief --------------------------------------------------------
  mischiefCooldownHours: 24, // per target, across all players
  backfireChance: 0.15,      // lands on one of your own instead
  glassStress: 35,
  glassBoltChance: 0.12,
  lunchHunger: 25,
  rumourStress: 20,
  rumourHours: 24,           // shunned creatures eat last
  hatHours: 72,
  mischiefCap: 80,           // mischief can't push a meter past this
  calmPerHour: 1,
  stressHurtsAt: 60,         // only matters if also hungry (above 70)
  stressDamage: 0.25,

  // ---- Scenery ---------------------------------------------------------
  maxPlants: 24,
  maxPlantsPerPlayer: 8,
  plantDays: [12, 22],
  maxDecorPerPlayer: 4,      // a fifth replaces your oldest

  // ---- Safety nets -----------------------------------------------------
  survivorsFloor: 3,         // the last few refuse to die, out of spite
  flavourEveryHours: 9,      // pointless log lines so there's always something

  // ---- Bookkeeping -----------------------------------------------------
  logKeep: 400,
  graveKeep: 40,
  newVisitAfterMinutes: 20,
  pinTries: 5,
  pinLockMinutes: 15,        // doubles each time, up to a day
};
