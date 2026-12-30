/** The habits of floor `lever` (../habits.ts): their names and what each one is; the rules give the values. */

/** A number the rules give. */
const N = NaN;

/** What it does about it. */
export const LEVER = {
  /** 1: a quarter keeps its last trades for the longest line of blocks that is wanted and stands nowhere yet; 0: first come, first served. */
  lines: N,
  /** Seconds a new quarter is kept for the block it was founded for (0: for nobody). */
  aim: N,
  /** 1: nothing of a line of blocks is begun in a quarter that has no room for all of it. */
  whole: N,
  /** Seconds before a new quarter that found no place is looked for again, when those that stand have another way (0: at once). */
  retry: N,
  /** The age from which a new quarter of workshops stands near what its first block works with (0: near the centre), and how much a reserve holds to count as a place where that is found. */
  feeds: N,
  feedsHeld: N,
  /** Tiles from a workshop to its carriers beyond which a new relay is put up near it, and how many places of relays at most. */
  relayReach: N,
  relayPlaces: N,
  /** The age from which pickers go to a rich field farther out before all else, how many of them in each quarter there, and how many such quarters for one thing. */
  farFrom: N,
  /** Seconds between two such quarters for the same thing. */
  farAgain: N,
  pickers: N,
  fields: N,
  /** Blocks of bonus in one quarter at most, and the trees each cutter wants about it. */
  bonuses: N,
  /** 1: lines of trains from the mines to the workshops, from this age on, where the mine is at least so many tiles away; lines at most, wagons of a train, and places of a mine that has one. */
  trains: N,
  trainFrom: N,
  trainFar: N,
  trainLines: N,
  wagons: N,
  trainPosts: N,
  /** Trains between quarters of the city: lines at most, the carriers one must spare (flow by distance, hauls.ts), and the fewest tiles between two stops. */
  shuttles: N,
  shuttleSpares: N,
  shuttleFar: N,
  /** Posts of a hamlet (act/hamlets.ts): what one train carries away. */
  hamletPosts: N,
  /** Workshops where a train stops, for the thing it brings, at most. */
  trainShops: N,
  /** Pieces of what a train brings that the city keeps before its miners stop. */
  trainStock: N,
  /** Kept for one line (know/reserve.ts): tiles of a typical one, share of them raised, and what is kept beyond its price. */
  lineTiles: N,
  lineRaised: N,
  lineMargin: N,
  /** Share of the reserve of a line asked for before the age of the train, when no order is held back for it. */
  lineEarly: N,
  /** What the walks that carters take off the hands of diggers and cutters count, beside a bonus for the whole of their time. */
  carters: N,
  treesEach: N,
  /** The same in a quarter of homes. With this many people free the city opens places before anything lacks, and for each as many more it looks as much nearer. */
  homeBonuses: N,
  crowd: N,
  /** Posts or workshops of one trade in a quarter that a crowd may add. */
  crowdPlaces: N,
  /** People at the nurseries, all together, at most before this age: the hands go to the carriers and the planks first. */
  nurseryHands: N,
  nurseryFrom: N,
  /** A wish whose price takes this many seconds to gather is worth half. */
  patience: N,
  /** With this many empty places of carriers, one more relay would stay empty too. */
  emptyPlaces: N,
  /** Nurseries for each place that cuts what they plant, when it lacks. */
  nurseries: N,
  /** The same when those who cut wait for it to grow again. */
  replant: N,
  /** Reviews without a step before a street is idle, and the least tiles of a stretch worth taking away. */
  quiet: N,
  stretch: N,
  /** A walk counted gets longer by this share at most when a street goes. */
  longer: N,
  /** Reviews in a row a quarter serves nothing before it goes, and the seconds of work at a review that count as none. */
  stillReviews: N,
  stillWork: N,
  /** A quarter is moved when it saves this share of the time of all, and pays for itself in so many seconds. */
  moveGain: N,
  payback: N,
  /** With fewer people free than this, more of them are wanted; with more, no home is built for newcomers. */
  fewFree: N,
  /** Quarters of homes allowed when many beds lack. */
  manyFree: N,
  /** Seconds before an answer is judged by what is made then, and those one that brought nothing is left aside. */
  proof: N,
  aside: N,
  /** Seconds after which an order that left nothing behind (no workshop, no site) is given again. */
  lostAfter: N,
  /** More of it than before by this share: the answer helped. */
  helped: N,
  /** Steps up a chain, and quarters of one sort for a machine that stands in the dark. */
  sorts: N,
  /** Minutes ahead of its need from which a thing can wait, and what is left of its worth then. */
  aheadOf: N,
  leisure: N,
  /** Places ordered at once for one thing, at most. */
  atOnce: N,
  /** Food of a post in a minute counted at most, how much more what does not run out is worth, and places left empty with which one more post is no use. */
  foodPerPost: N,
  foodLasting: N,
  foodEmpty: N,
  /** A picker or a hunter that brings less than this share of its rate has nothing left about it. */
  foodWorn: N,
  /** What a bonus where the city lacks the thing made there is worth more; the most a bonus is worth; under this it is not one. */
  bonusLacks: N,
  bonusMost: N,
  bonusLeast: N,
  /** What the time of the people is worth against the other wishes, and how many are looked at in one round. */
  bonusGain: N,
  bonusAtOnce: N,
  /** The most the research of a block is worth, after the quests of the age, and how many of them wait their turn. */
  studyWorth: N,
  studiesMost: N,
  /** The same for the homes, where a block helps those who live there wherever they go, and how many of them are looked at beside the others. */
  homeGain: N,
  homesMost: N,
  /** What the research of a larger home is worth. */
  larger: N,
  /** Quarters with a relay, at most. */
  carriersMost: N,
  /** Quarries of their own for one thing, at most. */
  pits: N,
  /** Seconds before one more pile is put up at the same place. */
  pileAgain: N,
  /** Reserves of their own, at most, beside those of the quarters. */
  piles: N,
  /** With less than this share of the places of the city free, its reserves are full. */
  nearlyFull: N,
  /** Ripe plants each picker finds about it before one more comes. */
  ripe: N,
  /** Blocks of a camp that has grown, and seconds between two new ones. */
  grown: N,
  campAgain: N,
  /** A short cut is this share of the way by the paths at most, and saves this share of the time of all at least. */
  shorter: N,
  shortcutLeast: N,
  /** Tiles from a workshop to its larder at most. */
  larderReach: N,
  /** Seconds between two looks at what the larders fetch. */
  larderEvery: N,
  /** People for each larder, and larders at most. 0 (off): on the trial saves they gave more quests but fewer researches and people (8 to try again). */
  larderPeople: N,
  larders: N,
  /** Seconds before one more pile is put up for the same workshop. */
  larderAgain: N,
  /** Priority of a larder (0 to 2): at 1 it is filled once the workshops of priority 1 are served; at 2, before them. */
  larderPriority: N,
  /** Tiles from a post to the reserves it brings to, and seconds before one more is founded for the same post. */
  storeNear: N,
  /** Tiles about a quarter of pickers, what makes a rich field of it (times what one post needs), a poorer one when all is bare, and how far from the camp each may be. */
  field: N,
  richField: N,
  poorField: N,
  farOut: N,
  dryOut: N,
  /** Nearer than this the city has its own pickers; places tried every so many tiles; seconds before the same field is tried again. */
  fieldNearest: N,
  fieldStep: N,
  /** Plants of a field for each picker; the shore looked for as far as this. */
  plantsEach: N,
  shore: N,
  /** Tiles to the reserve of a field put up in a quarter, and the most that counts. */
  fieldPile: N,
  fieldPileMost: N,
  /** Quarters of harvest with which none more is founded by the water. */
  harvestQuarters: N,
  /** How near a reserve is to the post it serves. */
  pileNear: N,
  /** Quarters put up for the current of others, at most. */
  plants: N,
  /** Reviews a quarter is too young to go, a move may take, and one that failed is left alone. */
  youngReviews: N,
  moveReviews: N,
  failedReviews: N,
  /** Stretches of street offered at one review, and tried at most. */
  streetsOffered: N,
  streetsTried: N,
  /** A way from the middle of the city gets longer by this much at most. */
  wayLonger: N,
  /** Units waiting in the order of one quarter, at most. */
  queue: N,
  /** Quarters of one sort, at most, for a piece no other has room for. */
  quarterSorts: N,
  /** The same for the quarters of mines: a deposit is dug out, the next one is farther. A quarter with fewer pieces left about it takes no new mine. */
  mineQuarters: N,
  lean: N,
  /** Quarters allowed from which many more pieces are wanted at once. */
  surge: N,
  /** As many sorts of homes refused within this time: the quarter has no ground left for homes. */
  sortsTried: N,
};
