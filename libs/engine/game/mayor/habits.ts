/**
 * The habits of the mayor: the numbers it decides with, tried and kept by the town council (apps/game-rules/tools/council.ts).
 */
export const HABITS = {
  /** People left without work when a raw thing lacks: for the sites and the new posts. */
  free: 2,
  /** Growing quarters served in one round, everything loaded before leaving. */
  round: 3,
  /** Carriers wanted for each workshop or post to begin with (the mayor changes it each morning, between the two bounds), and at most this share of the people. */
  porters: 0.8,
  portersLeast: 0.4,
  portersMost: 1.2,
  porterShare: 1 / 3,
  /** With more than this share of the carriers without a load, no more of them. */
  unladen: 0.2,
  /** Tiles from a workshop to its carriers beyond which a new relay is put up near it, and how many places of relays at most. */
  relayReach: 45,
  relayPlaces: 4,
  /** Days of food the mayor wants ahead, from the reserves and the posts; the share of its nominal rate a food post brings. */
  foodDays: 1.5,
  /** Pieces of food a day for each one in a city that eats together: the common meals empty the reserves, those who come after find nothing. */
  foodEach: 4,
  foodYield: 0.4,
  /** With posts that bring this many times what is eaten, no more hands go to the food, however empty the reserves. */
  foodOver: 1.5,
  /** The share of its nominal pace somebody brings at least, for what is looked ahead, and the minutes in which the city would like to have all that the age still asks for. */
  realPace: 0.3,
  /** The least share of it that is believed, however little was seen. */
  leastPace: 0.03,
  ahead: 15,
  /** Minutes in which a home is ordered, built and filled: the beds wanted are those of the people who come meanwhile. */
  homeLead: 12,
  /** Stacks kept, instead of one, for each building that makes what the age waits for. */
  slowPiles: 3,
  /** Planks kept for a mine or a post, that what can wait does not take. */
  planks: 16,
  /** Nurseries and cutters come while the reserves hold still this many times what is low. */
  treesAhead: 2,
  /** The age from which pickers go to a rich field farther out before all else, how many of them in each quarter there, and how many such quarters for one thing. */
  farFrom: 4,
  /** Seconds between two such quarters for the same thing. */
  farAgain: 900,
  pickers: 8,
  fields: 4,
  /** Blocks of bonus in one quarter at most, and the trees each cutter wants about it. */
  bonuses: 2,
  treesEach: 4,
  /** The same in a quarter of homes. With this many people free the city opens places before anything lacks, and for each as many more it looks as much nearer. */
  homeBonuses: 3,
  crowd: 30,
  /** Posts or workshops of one trade in a quarter that a crowd may add. */
  crowdPlaces: 6,
  /** People at the nurseries, all together, at most before this age: the hands go to the carriers and the planks first. */
  nurseryHands: 4,
  nurseryFrom: 3,
  /** Seconds an empty or ordered food post still counts, while somebody is free to take it. */
  foodFill: 300,
  /** A wish whose price takes this many seconds to gather is worth half. */
  patience: 300,
  /** With this many empty places of carriers, one more relay would stay empty too. */
  emptyPlaces: 3,
  /** Nurseries for each place that cuts what they plant, when it lacks. */
  nurseries: 0.5,
  /** The same when those who cut wait for it to grow again. */
  replant: 1.5,
  /** Reviews without a step before a street is idle, and the least tiles of a stretch worth taking away. */
  quiet: 3,
  stretch: 12,
  /** A walk counted gets longer by this share at most when a street goes. */
  longer: 0.04,
  /** Reviews in a row a quarter serves nothing before it goes, and the seconds of work at a review that count as none. */
  stillReviews: 3,
  stillWork: 30,
  /** A quarter is moved when it saves this share of the time of all, and pays for itself in so many seconds. */
  moveGain: 0.02,
  payback: 3 * 3600,
};
