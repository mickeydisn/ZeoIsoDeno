/**
 * The habits of the mayor: all the numbers it decides with, by floor. Only their names and what they mean are here: the
 * values are `settings.mayor` of the game rules (iso-config/game-rules/mayor.json), read at `new Brain(rules)` by `loadHabits`. The
 * town council tries them by name (`wish.links=8`, agent-tools/simulations/council.ts). What measures the ground (tiles,
 * steps of a search) stays beside the code that walks it. The `player*` floors are those of the mayor of the player (../../cityMayor/tune.ts).
 */
/** A number the rules give. */
const N = NaN;

import { TUNE } from "../../cityMayor/tune.ts";
import { ACT } from "./habits/act.ts";
import { KNOW } from "./habits/know.ts";
import { LEVER } from "./habits/lever.ts";

export const HABITS = {
  know: KNOW,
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
  lever: LEVER,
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
  act: ACT,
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
    /** Seconds before the city planner is asked again. */
    city: N,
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
    /** Ground one search for a way may look at before it gives up, as tiles tried (about a microsecond each). */
    most: N,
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
    city: [] as number[],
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
