/**
 * The numbers of the mayor of the player, by floor. Only their names and what they mean are here: the values are the
 * `player*` floors of `settings.mayor` (iso-config/game-rules/mayor.json). They are checked and loaded with the habits
 * of the other mayor (../mayor/know/habits.ts, `loadHabits`), and travel to the thread that plans in `PlanAsk.tune`.
 */
/** A number the rules give. */
const N = NaN;
/** Tiles of a sort of quarter at its medium size, and how far it reaches. */
const size = (): number[] => [];

export const TUNE = {
  /** His day (day/). */
  playerDay: {
    /** Seconds of a stake, and of the site of a quarter; before he leaves a quarter whose start does not come. */
    stake: N,
    site: N,
    late: N,
    /** Tiles of line between two stakes. */
    apart: N,
    /** Seconds before he looks again whether the city changed, once he has nothing to do. */
    look: N,
    /** Seconds between two stretches bettered while he rests. */
    pave: N,
    /** Units a new quarter gets, and those of an order to enlarge one. */
    units: N,
    more: N,
    /** Streets tried from a quarter to its street. */
    waysIn: N,
    /** Refusals kept at most. */
    kept: N,
    /** By the paths when they are no longer than this many times the straight way, which is longer than `near`. */
    round: N,
    near: N,
    /** Tiles at most from a quarter that just came to its street. */
    joinLong: N,
  },
  /** What the player may ask. */
  playerOrders: {
    /** Streets of one order to extend; orders waiting at most; tiles of a section at most. */
    streets: N,
    waiting: N,
    sectionMost: N,
    /** The size of the city he makes alone, in quarters. */
    city: N,
  },
  /** What he does next (plan/decide.ts). */
  playerPlan: {
    /** Crossings planned at a time; quarters for each street that stands, before he lays another. */
    ahead: N,
    each: N,
    /** Tiles of old path made wide at once, and how near they are to one another. */
    widen: N,
    near: N,
    /** Sections given at once: the rules may refuse the first ones. */
    choice: N,
    /** The least length of a street that a seam cuts. */
    short: N,
    /** Streets tried for the place they would give, and tiles of walk one new tile of street is worth. */
    tried: N,
    tile: N,
    /** A section whose middle is this near to a refused one of the same sort is the same one. */
    same: N,
    /** When no path touches the totem, the streets are those that pass this near to it. */
    seek: N,
  },
  /** Where a quarter goes (plan/places.ts, plan/town.ts, plan/wanted.ts). */
  playerPlace: {
    /** How far a family may be ahead of the one that lacks most, in shares. */
    familyAhead: N,
    /** Tiles kept about what a quarter has grown on. */
    room: N,
    /** The side of the smallest ground of a quarter: a strip narrower than that stays empty. */
    plot: N,
    /** For pickers: the times what a post asks that make a place full, what each full one is worth in tiles, and the places compared. */
    full: N,
    takes: N,
    looked: N,
    /** Tiles from the start of a quarter of mines: to the deposit it is founded for, and to those it counts as its own. */
    digs: N,
    reached: N,
    /** Alone, he digs no farther than this from the totem. */
    far: N,
    /** Streets to come whose ground is kept free: the next ones. */
    soon: N,
    /** Plots given at once: the rules may refuse the first ones. */
    plots: N,
    /** A compact city: a plot this near to the town touches it, each tile farther counts `apart` times; what less than the full ground costs, and how far from the best a plot is still as good; tiles of walk. */
    touch: N,
    apart: N,
    shortOf: N,
    alike: N,
    /** And there: how far the lands kept may lie on one another; the tiles of side against a neighbour that are worth one of walk, those counted at most; the tiles of ground lost in a strip that cost one; what water with no way over costs. */
    lap: N,
    sideWorth: N,
    sidesMost: N,
    stripCost: N,
    wet: N,
    /** Tiles kept free about a seam, for its mine. */
    mines: N,
  },
  /** What a city wants, for one of the others: the first of the list comes first when two are alike. */
  playerShares: { home: N, harvest: N, store: N, craft: N, farm: N, mine: N, research: N, stone: N },
  /** The medium size of each sort of quarter (plan/room.ts; measured with the generator on played cities); `slack`: ground counted for each tile needed. */
  playerMedium: {
    slack: N,
    else: size(),
    grow_home1: size(),
    grow_research1: size(),
    grow_harvest1: size(),
    grow_craft1: size(),
    grow_store1: size(),
    grow_home2: size(),
    grow_research2: size(),
    grow_craft2: size(),
    grow_store2: size(),
    grow_farm2: size(),
  },
  /** What he also sees to when alone (chores/): seconds between two looks. */
  playerChores: { gear: N, dig: N },
};
export type Tune = typeof TUNE;

/** His walk (day/way.ts): a fixed look, no rule. Costs in times a tile of path or of open ground. */
export const WALK = {
  /** His speed, in times the one of a walker: his ways go round by the paths. */
  pace: 1.15,
  /** A tile off the paths, in tiles of path. */
  off: 4,
  /** A tree or a rock, and a tile of his own building, in tiles of open ground. */
  plant: 3,
  own: 8,
  /** A building or water, only when there is no other way at all. */
  forced: 30,
  /** Tiles from which a straight piece over open ground is bowed. */
  bow: 5,
};

/** Takes the values an ask brought: the thread that plans has no rules. */
export function useTune(values: Tune): void {
  for (const floor of Object.keys(TUNE) as (keyof Tune)[]) Object.assign(TUNE[floor], values[floor]);
}
