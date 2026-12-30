/**
 * The habits of the mayor: all the numbers it decides with, by floor of its code (brain.ts). The town council tries
 * them by name (`wish.links=8`, agent-tools/simulations/council.ts). What measures the ground (tiles, steps of a search)
 * stays beside the code that walks it.
 */
export const HABITS = {
  /** What it foresees and remembers. */
  know: {
    /** 1: what the sites, the orders and the savings of the city wait for counts as needed, like what the quests ask. */
    sites: 0,
    /** Minutes in which that should be made. */
    siteMinutes: 10,
    /** Makers whose full pace is under this share of what is wanted are too few, whatever the carriers do. */
    outpaced: 0.5,
    /** With more than this share of the carriers without a load, no more of them. */
    unladen: 0.2,
    /** Days of food the mayor wants ahead, from the reserves and the posts; the share of its nominal rate a food post brings. */
    foodDays: 1.5,
    /** Pieces of food a day for each one in a city that eats together: the common meals empty the reserves, those who come after find nothing. */
    foodEach: 4,
    foodYield: 0.4,
    /** The share of its nominal pace somebody brings at least, for what is looked ahead, and the minutes in which the city would like to have all that the age still asks for. */
    realPace: 0.3,
    /** The least share of it that is believed, however little was seen. */
    leastPace: 0.03,
    ahead: 15,
    /** The part of the food that may lack while homes for newcomers are still built: less and less of them up to it. */
    unfedMost: 0.15,
    /** Above this share of the people without work for long, nobody more is drawn in: the free beds are closed. */
    idleMost: 0.12,
    /** Seconds an empty or ordered food post still counts, while somebody is free to take it. */
    foodFill: 300,
    /** Seconds an act that found no place rests, twice as long each time, up to a bound. */
    rest: 90,
    longestRest: 1800,
    /** Seconds before an act is judged by what it did for its wish (a quarter of a day); cases that count for a doubt; how little and how much it is believed (lessons.ts). */
    verdict: 360,
    doubt: 2,
    distrust: 0.7,
    trust: 1.3,
    /** Seconds the city saves for a wish that has other answers, and those it then turns to these. */
    inVain: 480,
    givenUp: 1800,
    /** A wish not seen for so many seconds is a new one when it comes back. */
    lost: 120,
    /** Seconds of game between two looks, and between two reviews. */
    review: 1200,
    /** Under this share of the time of all, a need is not one; how many are kept. */
    needLeast: 0.008,
    /** Reviews before an answer is judged, reviews one that changed nothing is left aside; a need helped is under this share of what it was. */
    judged: 2,
    reviewsAside: 3,
    needHelped: 0.9,
    /** A workshop is dry: under one batch while the reserves hold more than this; its share of the time lately (mean over so many seconds) from which it counts; days without work after which it is forgotten. */
    dryHeld: 40,
    dryAt: 0.3,
    drySpan: 300,
    dryForget: 0.5,
  },
  /** What it would like, and from when (its worth: wish/worth.ts). */
  wish: {
    /** Minutes in which a home is ordered, built and filled: the beds wanted are those of the people who come meanwhile. */
    homeLead: 12,
    /** Those on their way get their beds only while fewer people than this share of the town are free. */
    spareHands: 0.08,
    /** With fewer people than this, the next ones are worth more, up to that much. */
    armsFew: 40,
    armsMost: 0.19,
    /** Nurseries and cutters come while the reserves hold still this many times what is low. */
    treesAhead: 2,
    /** Tiles about a fire that are lit. */
    lightReach: 24,
    /** The age from which the quarters are lit. */
    lightFrom: 2,
    /** With no more quests than this left, or one that lasts so many seconds, or from this age on, the great work begins. */
    lastQuests: 4,
    questLasts: 600,
    workFrom: 4,
    /** Things that lack looked at in one round, and those that want room. */
    links: 12,
    rooms: 4,
    /** From this jam on more carriers come, up to this share of the people. */
    jammed: 0.6,
    jamShare: 0.3,
    /** Seconds before more carriers are asked for again, when they are jammed and when workshops starve. */
    jamAgain: 180,
    starveAgain: 90,
    /** From this age on workshops that starve ask for carriers, when there is one for so many of those there are. */
    starvesFrom: 5,
    starves: 6,
    /** With that many tablets in reserve, what is picked is learnt to be sown before it runs out. */
    spareTablets: 20,
    /** The age from which nurseries are thought of. */
    plantsFrom: 2,
    /** Units of study wanted at each age, and people for each. */
    studies: [2, 3, 4, 5, 6, 7, 7, 7, 7],
    students: 7,
  },
  /** What it does about it. */
  lever: {
    /** 1: a quarter keeps its last trades for the longest line of blocks that is wanted and stands nowhere yet; 0: first come, first served. */
    lines: 1,
    /** Seconds a new quarter is kept for the block it was founded for (0: for nobody). */
    aim: 2400,
    /** 1: nothing of a line of blocks is begun in a quarter that has no room for all of it. */
    whole: 1,
    /** Seconds before a new quarter that found no place is looked for again, when those that stand have another way (0: at once). */
    retry: 900,
    /** The age from which a new quarter of workshops stands near what its first block works with (0: near the centre), and how much a reserve holds to count as a place where that is found. */
    feeds: 1,
    feedsHeld: 40,
    /** Tiles from a workshop to its carriers beyond which a new relay is put up near it, and how many places of relays at most. */
    relayReach: 45,
    relayPlaces: 4,
    /** The age from which pickers go to a rich field farther out before all else, how many of them in each quarter there, and how many such quarters for one thing. */
    farFrom: 4,
    /** Seconds between two such quarters for the same thing. */
    farAgain: 900,
    pickers: 8,
    fields: 4,
    /** Blocks of bonus in one quarter at most, and the trees each cutter wants about it. */
    bonuses: 3,
    /** 1: lines of trains from the mines to the workshops, from this age on, where the mine is at least so many tiles away; lines at most, wagons of a train, and places of a mine that has one. */
    trains: 1,
    trainFrom: 4,
    trainFar: 45,
    trainLines: 4,
    wagons: 4,
    trainPosts: 6,
    /** Trains between quarters of the city: lines at most, the carriers one must spare (flow by distance, hauls.ts), and the fewest tiles between two stops. */
    shuttles: 6,
    shuttleSpares: 2,
    shuttleFar: 40,
    /** Posts of a hamlet (act/hamlets.ts): what one train carries away. */
    hamletPosts: 2,
    /** Workshops where a train stops, for the thing it brings, at most. */
    trainShops: 4,
    /** Pieces of what a train brings that the city keeps before its miners stop. */
    trainStock: 640,
    /** What the walks that carters take off the hands of diggers and cutters count, beside a bonus for the whole of their time. */
    carters: 1,
    treesEach: 4,
    /** The same in a quarter of homes. With this many people free the city opens places before anything lacks, and for each as many more it looks as much nearer. */
    homeBonuses: 3,
    crowd: 30,
    /** Posts or workshops of one trade in a quarter that a crowd may add. */
    crowdPlaces: 6,
    /** People at the nurseries, all together, at most before this age: the hands go to the carriers and the planks first. */
    nurseryHands: 4,
    nurseryFrom: 3,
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
    /** With fewer people free than this, more of them are wanted; with more, no home is built for newcomers. */
    fewFree: 6,
    /** Quarters of homes allowed when many beds lack. */
    manyFree: 30,
    /** Seconds before an answer is judged by what is made then, and those one that brought nothing is left aside. */
    proof: 900,
    aside: 3600,
    /** Seconds after which an order that left nothing behind (no workshop, no site) is given again. */
    lostAfter: 180,
    /** More of it than before by this share: the answer helped. */
    helped: 1.1,
    /** Steps up a chain, and quarters of one sort for a machine that stands in the dark. */
    sorts: 10,
    /** Minutes ahead of its need from which a thing can wait, and what is left of its worth then. */
    aheadOf: 20,
    leisure: 0.5,
    /** Places ordered at once for one thing, at most. */
    atOnce: 4,
    /** Food of a post in a minute counted at most, how much more what does not run out is worth, and places left empty with which one more post is no use. */
    foodPerPost: 8,
    foodLasting: 2,
    foodEmpty: 2,
    /** A picker or a hunter that brings less than this share of its rate has nothing left about it; plants of a field for each picker; the shore looked for as far as this. */
    foodWorn: 0.35,
    /** What a bonus where the city lacks the thing made there is worth more; the most a bonus is worth; under this it is not one. */
    bonusLacks: 0.06,
    bonusMost: 0.16,
    bonusLeast: 0.0004,
    /** What the time of the people is worth against the other wishes, and how many are looked at in one round. */
    bonusGain: 3,
    bonusAtOnce: 5,
    /** The most the research of a block is worth, after the quests of the age, and how many of them wait their turn. */
    studyWorth: 0.07,
    studiesMost: 4,
    /** The same for the homes, where a block helps those who live there wherever they go, and how many of them are looked at beside the others. */
    homeGain: 16,
    homesMost: 6,
    /** What the research of a larger home is worth. */
    larger: 0.05,
    /** Quarters with a relay, at most. */
    carriersMost: 8,
    /** Quarries of their own for one thing, at most. */
    pits: 3,
    /** Seconds before one more pile is put up at the same place. */
    pileAgain: 900,
    /** Reserves of their own, at most, beside those of the quarters. */
    piles: 8,
    /** With less than this share of the places of the city free, its reserves are full. */
    nearlyFull: 0.2,
    /** Ripe plants each picker finds about it before one more comes. */
    ripe: 6,
    /** Blocks of a camp that has grown, and seconds between two new ones. */
    grown: 4,
    campAgain: 900,
    /** A short cut is this share of the way by the paths at most, and saves this share of the time of all at least. */
    shorter: 0.6,
    shortcutLeast: 0.004,
    /** Tiles from a workshop to its larder at most. */
    larderReach: 12,
    /** Seconds between two looks at what the larders fetch. */
    larderEvery: 30,
    /** People for each larder, and larders at most. 0 (off): on the trial saves they gave more quests but fewer researches and people (8 to try again). */
    larderPeople: 25,
    larders: 0,
    /** Seconds before one more pile is put up for the same workshop. */
    larderAgain: 1800,
    /** Priority of a larder (0 to 2): at 1 it is filled once the workshops of priority 1 are served; at 2, before them. */
    larderPriority: 1,
  },
  /** Which one first, and what it saves for. */
  choose: {
    /** Orders given in one round. */
    orders: 6,
    /** Wishes whose lacks are kept from the next ones. */
    shut: 6,
    /** People free with which a new trade is worth all it can be. */
    hands: 20,
    /** Wishes the city saves for, and how much more one begun is worth: it does not change its mind at each round. */
    saved: 2,
    kept: 1.5,
    /** Ropes never spent on anything but the camps and the fields. */
    seedRopes: 4,
    /** Orders in hand at once while nobody but the mayor carries. */
    handful: 3,
  },
  /** Who works where, and its own hands. */
  act: {
    /** Seconds what is to be founded waits behind the deliveries of the mayor, at most. */
    turn: 120,
    /** People left without work when a raw thing lacks: for the sites and the new posts. */
    free: 2,
    /** Growing quarters served in one round, everything loaded before leaving. */
    round: 3,
    /** Carriers wanted for each workshop or post to begin with (the mayor changes it each morning, between the two bounds), and at most this share of the people. */
    porters: 0.8,
    portersLeast: 0.4,
    portersMost: 1.2,
    porterShare: 1 / 3,
    /** Carriers kept for each one the flow and the distances ask for; and the share of the places kept at least. */
    porterRoom: 1.4,
    porterFloor: 0.3,
    /** With posts that bring this many times what is eaten, no more hands go to the food, however empty the reserves. */
    foodOver: 1.5,
    /** Stacks kept, instead of one, for each building that makes what the age waits for. */
    slowPiles: 3,
    /** Seconds a crew must have been too big before it is cut: with people free, and when every hand counts. */
    steady: 300,
    steadyBusy: 120,
    /** With fewer pieces than this in the reserves, the loads the pickers hold are called in, when they make this many together; seconds between two calls. */
    callUnder: 30,
    callFor: 20,
    callAgain: 180,
    /** Seeds the mayor picks by hand for the fields. */
    seeds: 30,
    /** Tiles from the field beyond which it goes there for them, with three times as many to bring. */
    seedsNear: 200,
    /** With less of it than this, what no post can dig is dug by hand. */
    scarce: 40,
    /** Seconds a research waits for a thing nobody has before another takes its turn. */
    studyStarved: 120,
    /** With less of it than this at home, a load this small is worth the run. */
    outpostScarce: 50,
    /** With nowhere to put anything down yet, a run brings no more than this: a bag full of one thing has no room for the others, for ever. */
    byBag: 20,
    /** Crews that give a worker at each review, at least; share of the empty places of the carriers that are filled this way. */
    lenders: 3,
    relayed: 0.5,
    /** Seconds a workshop whose people only stood waiting is kept before it is closed, and closed before it tries again. */
    halted: 1440,
    haltedFor: 720,
    /** Seconds what is wanted first lacks without one more of it before it is a block; those a way out has to show that it helps, before one that did not is tried again, and those people are called back for. */
    blocked: 240,
    wayProof: 150,
    wayAgain: 1200,
    wayCall: 60,
    /** The share of a full load with which those who pick are called in. */
    called: 0.6,
    /** The share of the carriers of a relay that may wait for the next load. */
    slack: 0.15,
    /** Weight of one look at them among the last ones, and seconds a post stays without those it had no work for. */
    spared: 420,
  },
};

/** Tries other habits: "wish.links=8,know.ahead=20". A name that does not exist is an error. */
export function tryHabits(list: string): void {
  for (const pair of list.split(",").filter(Boolean)) {
    const [name, value] = pair.split("="), [floor, key] = name.split("."), of = (HABITS as unknown as Record<string, Record<string, unknown>>)[floor];
    if (typeof of?.[key] !== "number" || !Number.isFinite(Number(value))) throw new Error(`no such habit: ${pair} (${Object.entries(HABITS).flatMap(([f, x]) => Object.keys(x).map((k) => `${f}.${k}`)).join(", ")})`);
    of[key] = Number(value);
  }
}
