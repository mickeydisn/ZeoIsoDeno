/**
 * The habits of the mayor: all the numbers it decides with, by floor. Only their names and what they mean are here: the
 * values are `settings.mayor` of the game rules (iso-config/game-rules/mayor.json), read at `new Brain(rules)` by `loadHabits`. The
 * town council tries them by name (`wish.links=8`, agent-tools/simulations/council.ts). What measures the ground (tiles,
 * steps of a search) stays beside the code that walks it. The `player*` floors are those of the mayor of the player (../../cityMayor/tune.ts).
 */
/** A number the rules give. */
const N = NaN;

import { TUNE } from "../../cityMayor/tune.ts";

export const HABITS = {
  /** What it foresees and remembers. */
  know: {
    /** 1: what the sites, the orders and the savings of the city wait for counts as needed, like what the quests ask. */
    sites: N,
    /** Minutes in which that should be made. */
    siteMinutes: N,
    /** Makers whose full pace is under this share of what is wanted are too few, whatever the carriers do. */
    outpaced: N,
    /** With more than this share of the carriers without a load, no more of them. */
    unladen: N,
    /** Days of food the mayor wants ahead, from the reserves and the posts; the share of its nominal rate a food post brings. */
    foodDays: N,
    /** Pieces of food a day for each one in a city that eats together: the common meals empty the reserves, those who come after find nothing. */
    foodEach: N,
    foodYield: N,
    /** The share of its nominal pace somebody brings at least, for what is looked ahead, and the minutes in which the city would like to have all that the age still asks for. */
    realPace: N,
    /** The least share of it that is believed, however little was seen. */
    leastPace: N,
    ahead: N,
    /** The part of the food that may lack while homes for newcomers are still built: less and less of them up to it. */
    unfedMost: N,
    /** Above this share of the people without work for long, nobody more is drawn in: the free beds are closed. */
    idleMost: N,
    /** Seconds an empty or ordered food post still counts, while somebody is free to take it. */
    foodFill: N,
    /** Seconds an act that found no place rests, twice as long each time, up to a bound. */
    rest: N,
    longestRest: N,
    /** Seconds before an act is judged by what it did for its wish (a quarter of a day); cases that count for a doubt; how little and how much it is believed (lessons.ts). */
    verdict: N,
    doubt: N,
    distrust: N,
    trust: N,
    /** Seconds the city saves for a wish that has other answers, and those it then turns to these. */
    inVain: N,
    givenUp: N,
    /** A wish not seen for so many seconds is a new one when it comes back. */
    lost: N,
    /** Seconds of game between two looks, and between two reviews. */
    review: N,
    /** Under this share of the time of all, a need is not one; how many are kept. */
    needLeast: N,
    /** Reviews before an answer is judged, reviews one that changed nothing is left aside; a need helped is under this share of what it was. */
    judged: N,
    reviewsAside: N,
    needHelped: N,
    /** A workshop is dry: under one batch while the reserves hold more than this; its share of the time lately (mean over so many seconds) from which it counts; days without work after which it is forgotten. */
    dryHeld: N,
    dryAt: N,
    drySpan: N,
    dryForget: N,
    /** With fewer pieces than this of a thing waited for, its makers are looked at too. */
    chainDry: N,
    /** Under this share of the time of all, a need is not one; how many are kept. */
    needsKept: N,
    /** A site or a study that waits stops a part of the town. */
    waiting: N,
    /** What the lack of decor takes from the work of those who live there, the lack of seats from their walks. */
    decor: N,
    restless: N,
    /** A way this much longer than the straight line is as good as it gets. */
    straight: N,
    /** Pieces in a second of a thing the city did not make lately. */
    slow: N,
    /** A street nobody walked on for so many reviews is idle. */
    idleStreet: N,
    /** Minutes a research takes before the workshop it opens. */
    studyMinutes: N,
    /** Researches of the next age looked at, and the least and the most a town is believed to do of its ideal pace. */
    nextStudies: N,
    slowest: N,
    fastest: N,
    /** The people of a trade that wait for one reason, from this share of them on: that is the cause. */
    causeShare: N,
    /** Pieces in the reserves with which a workshop that lacks them waits for carriers. */
    held: N,
    /** Seconds between two marks of what was made, and how long they are kept. */
    marksKept: N,
    /** Seconds a load takes beside the walk; what a carrier walks for a load, in lengths of its way; the share of its day it carries. */
    handle: N,
    ways: N,
    awake: N,
    /** The share of what a carrier can hold that a load counts for at least: small loads are no reason for more carriers. */
    loaded: N,
    /** Minutes of use the reserves hold ahead: the time a load takes to come from a far post and to be shared out. */
    cover: N,
    /** The share of the people who make things, the others carry and build. */
    makers: N,
    /** Minutes one goal is given at least: shorter, every trade would need a crowd for a moment. */
    goalMinutes: N,
    /** Minutes between two workshops: a carrier comes, walks and puts down. The least minutes a goal takes, and a pace is counted on. */
    hop: N,
    goalLeast: N,
    paceLeast: N,
    /** A group leaves for a village when more than this many have had no work for that many seconds. */
    leavers: N,
    leaveAfter: N,
    /** Minutes a new workshop takes before its first piece. */
    setupMinutes: N,
    /** Under this many pieces a thing the hands know how to make is made by hand: no workshop is put up for it. */
    byHand: N,
  },
  /** What it would like, and from when (its worth: wish/worth.ts). */
  wish: {
    /** Minutes in which a home is ordered, built and filled: the beds wanted are those of the people who come meanwhile. */
    homeLead: N,
    /** Those on their way get their beds only while fewer people than this share of the town are free. */
    spareHands: N,
    /** With fewer people than this, the next ones are worth more, up to that much. */
    armsFew: N,
    armsMost: N,
    /** Nurseries and cutters come while the reserves hold still this many times what is low. */
    treesAhead: N,
    /** Tiles about a fire that are lit. */
    lightReach: N,
    /** The age from which the quarters are lit. */
    lightFrom: N,
    /** With no more quests than this left, or one that lasts so many seconds, or from this age on, the great work begins. */
    lastQuests: N,
    questLasts: N,
    workFrom: N,
    /** Things that lack looked at in one round, and those that want room. */
    links: N,
    rooms: N,
    /** From this jam on more carriers come, up to this share of the people. */
    jammed: N,
    jamShare: N,
    /** Seconds before more carriers are asked for again, when they are jammed and when workshops starve. */
    jamAgain: N,
    starveAgain: N,
    /** From this age on workshops that starve ask for carriers, when there is one for so many of those there are. */
    starvesFrom: N,
    starves: N,
    /** With that many tablets in reserve, what is picked is learnt to be sown before it runs out. */
    spareTablets: N,
    /** The age from which nurseries are thought of. */
    plantsFrom: N,
    /** Units of study wanted at each age, and people for each. */
    studies: [] as number[],
    students: N,
  },
  /** What it does about it. */
  lever: {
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
  },
  /** Which one first, and what it saves for. */
  choose: {
    /** Orders given in one round. */
    orders: N,
    /** Wishes whose lacks are kept from the next ones. */
    shut: N,
    /** People free with which a new trade is worth all it can be. */
    hands: N,
    /** Wishes the city saves for, and how much more one begun is worth: it does not change its mind at each round. */
    saved: N,
    kept: N,
    /** Ropes never spent on anything but the camps and the fields. */
    seedRopes: N,
    /** Orders in hand at once while nobody but the mayor carries. */
    handful: N,
  },
  /** Who works where, and its own hands. */
  act: {
    /** Seconds what is to be founded waits behind the deliveries of the mayor, at most. */
    turn: N,
    /** People left without work when a raw thing lacks: for the sites and the new posts. */
    free: N,
    /** Growing quarters served in one round, everything loaded before leaving. */
    round: N,
    /** Carriers wanted for each workshop or post to begin with (the mayor changes it each morning, between the two bounds), and at most this share of the people. */
    porters: N,
    portersLeast: N,
    portersMost: N,
    porterShare: N,
    /** Carriers kept for each one the flow and the distances ask for; and the share of the places kept at least. */
    porterRoom: N,
    porterFloor: N,
    /** With posts that bring this many times what is eaten, no more hands go to the food, however empty the reserves. */
    foodOver: N,
    /** Stacks kept, instead of one, for each building that makes what the age waits for. */
    slowPiles: N,
    /** Seconds a crew must have been too big before it is cut: with people free, and when every hand counts. */
    steady: N,
    steadyBusy: N,
    /** With fewer pieces than this in the reserves, the loads the pickers hold are called in, when they make this many together; seconds between two calls. */
    callUnder: N,
    callFor: N,
    callAgain: N,
    /** Seeds the mayor picks by hand for the fields. */
    seeds: N,
    /** Tiles from the field beyond which it goes there for them, with three times as many to bring. */
    seedsNear: N,
    /** With less of it than this, what no post can dig is dug by hand. */
    scarce: N,
    /** Seconds a research waits for a thing nobody has before another takes its turn. */
    studyStarved: N,
    /** With less of it than this at home, a load this small is worth the run. */
    outpostScarce: N,
    /** With nowhere to put anything down yet, a run brings no more than this: a bag full of one thing has no room for the others, for ever. */
    byBag: N,
    /** Crews that give a worker at each review, at least; share of the empty places of the carriers that are filled this way. */
    lenders: N,
    relayed: N,
    /** Seconds a workshop whose people only stood waiting is kept before it is closed, and closed before it tries again. */
    halted: N,
    haltedFor: N,
    /** Seconds what is wanted first lacks without one more of it before it is a block; those a way out has to show that it helps, before one that did not is tried again, and those people are called back for. */
    blocked: N,
    wayProof: N,
    wayAgain: N,
    wayCall: N,
    /** The share of a full load with which those who pick are called in. */
    called: N,
    /** The share of the carriers of a relay that may wait for the next load. */
    slack: N,
    /** Weight of one look at them among the last ones, and seconds a post stays without those it had no work for. */
    spared: N,
    /** People of a town so small that a crew too many holds it back; a larger one has its free hands. */
    smallTown: N,
    /** A pile this near a post is where those who work there put down what they take; nearer the camp than the other it is the city's. */
    pileBeside: N,
    downtown: N,
    /** Seeds the fields find in the reserves before anything else is made of them. */
    seedsKept: N,
    /** Weight of one look at them among the last ones, and seconds a post stays without those it had no work for. */
    look: N,
    /** How far from its mine a hamlet goes; seconds a piece may take to grow; seconds between two trips to one hamlet; the least its piles hold. */
    hamletReach: N,
    pieceSeconds: N,
    hamletPile: N,
    /** Tiles of a stretch of road, about: what is made for the next one. */
    stretch: N,
  },
  /** Seconds between two looks of one sort, and before the same thing is tried again. */
  every: {
    /** Seconds between two rounds of orders, while the hands are busy far away and at home. */
    afar: N,
    think: N,
    /** Seconds between two looks at who works where. */
    staff: N,
    /** Without carriers: seconds between two rounds of the full workshops. */
    relieve: N,
    /** Seconds before the same far site, or the same herd, is gone to again. */
    siteAgain: N,
    herdAgain: N,
    /** Seconds of game between two looks, and between two reviews. */
    needs: N,
    /** Seconds between two looks. */
    dry: N,
    /** Seconds between two marks of what was made, and how long they are kept. */
    mark: N,
    /** Seconds between two counts of what is left to make. */
    count: N,
    /** Tiles from a post to the reserves it brings to, and seconds before one more is founded for the same post. */
    storeByPost: N,
    /** Nearer than this the city has its own pickers; places tried every so many tiles; seconds before the same field is tried again. */
    fieldAgain: N,
    /** Seconds a post that found no place beside what it picks sends the mayor farther out. */
    elsewhere: N,
    /** Seconds between two looks at the bonuses. */
    bonuses: N,
    /** How far from its mine a hamlet goes; seconds a piece may take to grow; seconds between two trips to one hamlet; the least its piles hold. */
    hamletAgain: N,
    /** Seconds of game between two looks. */
    idle: N,
    /** Seconds the hands help at one place. */
    help: N,
    /** Seconds a quarter may wait for the room of its first block: then its neighbours have closed it in for good. */
    closedIn: N,
    /** Seconds before a piece that found no room is tried again in the same quarter. */
    pieceAgain: N,
    /** As many sorts of homes refused within this time: the quarter has no ground left for homes. */
    packed: N,
    /** The small chores of the hands and of the upkeep, each before it is done again. */
    sowAgain: N,
    ropeAgain: N,
    seedsAgain: N,
    digAgain: N,
    aside: N,
    farItem: N,
    fuelAgain: N,
    partAgain: N,
    trade: N,
    pave: N,
    roundAgain: N,
    haulAgain: N,
    shoreAgain: N,
  },
  /** From which age, and what goes with it. */
  from: {
    /** The age of the carters of the mines and harvests. */
    carters: N,
    /** Before this age the first reserves and the new homes stand by those they serve, no farther out than this. */
    young: N,
    youngReach: N,
  },
  /** The lines of trains (lever/trains.ts), beside what `lever.train*` says. */
  trains: {
    /** Seconds a train loads at the mine; seconds a plan holds while the city saves for it; and before a way that failed is tried again. */
    load: N,
    planned: N,
    again: N,
    /** The largest a mine is made for its train; what a line of coal, and one of stone or clay, is worth against one of ore. */
    levels: N,
    fuel: N,
    rough: N,
    /** A hamlet waits for its train: it comes before the lines that only spare steps. */
    hamlet: N,
    /** Under this share of what the reserves should hold of a thing, its far mine goes before the rest. */
    short: N,
    /** Pieces of one thing a line may cost at once. */
    bit: N,
    /** Seconds between two looks at what the lines carry; pieces a minute still carried by hand that are worth a wagon. */
    tuned: N,
    worthy: N,
  },
  /** Stocks that grow with the age: [at the start, more at each age]. */
  stock: {
    /** What the city holds of a thing before it is enough (knowledge.ts, the trees of goods.ts). */
    floor: [] as number[],
    /** Room wanted for one more thing. */
    roomy: [] as number[],
    /** A workshop with nobody keeps one worker under this stock. */
    idleCrew: [] as number[],
    /** Room in the piles by a far mine. */
    piles: [] as number[],
    /** The dearest research of a bonus that is looked at. */
    study: [] as number[],
  },
  /** What a bonus of each sort counts, beside the share of the people it helps: for the whole of their time. */
  bonus: { speed: N, yield: N, carry: N, work: N, workshops: N, harvest: N, walk: N, food: N, research: N, capacity: N } as Record<string, number>,
  /** What each wish is worth (wish/worth.ts says how each is read): [base, span, full at]. */
  worth: {
    /** What a wish for new places is worth with nobody free, what is added with many, and how many are many. */
    hands: [] as number[],
    fire: [] as number[],
    quest: [] as number[],
    beds: [] as number[],
    /** [base, people free with which it is worth nothing] */
    arms: [] as number[],
    food: [] as number[],
    late: [] as number[],
    /** [base, span, full at, the fewest that wait for it] */
    key: [] as number[],
    still: [] as number[],
    room: [] as number[],
    carriers: [] as number[],
    larder: [] as number[],
    power: [] as number[],
    trade: [] as number[],
    /** [base, span, span added by the time of the quest in hand, full at] */
    next: [] as number[],
    work: [] as number[],
    comfort: [] as number[],
    studies: [] as number[],
    transport: [] as number[],
    /** [the lines after the first, the first] */
    trains: [] as number[],
    shuttle: [] as number[],
    /** [else, when the city is short] */
    hamlet: [] as number[],
    feast: [] as number[],
    light: [] as number[],
    square: [] as number[],
    tidy: [] as number[],
    trees: [] as number[],
  },
  /** The mayor of the player: the floors of `TUNE` themselves, so that one load fills them. */
  ...TUNE,
};

export type MayorSettings = Record<string, Record<string, number | number[]>>;
type Floors = Record<string, Record<string, unknown>>;
const floors = HABITS as unknown as Floors;
const names = () => Object.entries(floors).flatMap(([f, x]) => Object.keys(x).map((k) => `${f}.${k}`));
/** The habits tried: they win over the rules. */
const tried = new Map<string, number>();

/** A stock that grows with the age (floor `stock`). */
export const byAge = ([start, each]: number[], age: number): number => start + each * age;

/** What is wrong with the block of the rules: a floor or a habit that does not exist, one that lacks, a wrong kind. */
export function habitProblems(raw: unknown): string[] {
  const out: string[] = [], block = (typeof raw === "object" && raw ? raw : {}) as Floors;
  for (const [floor, keys] of Object.entries(block)) {
    if (!floors[floor]) out.push(`${floor}: unknown floor`);
    else for (const key of Object.keys(keys)) if (!(key in floors[floor])) out.push(`${floor}.${key}: unknown habit`);
  }
  for (const name of names()) {
    const [floor, key] = name.split("."), v = block[floor]?.[key], list = Array.isArray(floors[floor][key]);
    if (!(list ? Array.isArray(v) && v.every(Number.isFinite) : Number.isFinite(v))) out.push(`${name}: expected ${list ? "a list of numbers" : "a number"}`);
  }
  return out;
}

/** Takes the values of the rules; what was tried stays. */
/** The rules whose values are in: the mayor of the player asks at each tick. */
let loaded: MayorSettings | undefined;

export function loadHabits(rules: { settings: { mayor?: MayorSettings } }): void {
  if (rules.settings.mayor && rules.settings.mayor === loaded) return;
  const given = rules.settings.mayor, problems = habitProblems(given);
  if (problems.length) throw new Error(`settings.mayor: ${problems.slice(0, 5).join(", ")}`);
  for (const [floor, keys] of Object.entries(floors)) for (const key of Object.keys(keys)) keys[key] = tried.get(`${floor}.${key}`) ?? structuredClone(given![floor][key]);
  loaded = given;
}

/** Tries other habits: "wish.links=8,know.ahead=20". A name that does not exist is an error. */
export function tryHabits(list: string): void {
  for (const pair of list.split(",").filter(Boolean)) {
    const [name, value] = pair.split("="), [floor, key] = name.split("."), of = floors[floor];
    if (typeof of?.[key] !== "number" || !Number.isFinite(Number(value))) throw new Error(`no such habit: ${pair} (${names().join(", ")})`);
    of[key] = Number(value);
    tried.set(name, Number(value));
  }
}
