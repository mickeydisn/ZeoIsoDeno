/**
 * What the rules say of the blocks of a quarter: the places its courts give, the trades that go together, the bonuses
 * and the lacks. Types only. The numbers that hold for every quarter are in `settings.quarters` (QuarterSettings);
 * what is said of one block is on its kind (KindRule, part of `GrowKind`), of one size on `GrowsDef.levels`.
 * A rules file with none of it plays as before (`GrowsDef.tiers`).
 */

/** What a block is for. Absent: a useful one (a trade, a home, a storage), which takes a place. */
export type KindRole = "court" | "bonus" | "key" | "decor" | "rest" | "monument";

/**
 * What a bonus acts on. In a workshop, harvest, mine, farm or storage quarter it holds for the quarter; in homes for
 * those who live there, wherever they work; in a centre of knowledge for the whole town, once for each kind of block.
 */
export type BonusOn = "speed" | "yield" | "carry" | "capacity" | "food" | "walk" | "work" | "research" | "harvest" | "workshops";

export interface KindBonus {
  on: BonusOn;
  /** In %. `food` is taken off what is eaten. */
  n: number;
  /** Only for these branches ("main": the one the quarter has most of). Absent: all. */
  for?: string[];
}

export interface KindRule {
  role?: KindRole;
  /** Of a court: the useful blocks it makes room for. */
  places?: number;
  bonus?: KindBonus[];
  /** Of a key: a second branch may be started. What else a key opens is said by the `asks` of those blocks. */
  opens?: "branch";
  /** Its branch: a family of trades, or for a storage the group of things it holds (`QuarterSettings.branches`). */
  branch?: string;
  /** Kinds of the same quarter; one of them must stand (or be ordered) before. */
  asks?: string[];
  /** Of a storage: the only things its places hold. It wins over `gives.storeAge`. */
  accepts?: string[];
  /** Its work needs this near the quarter: a deposit of what it digs, or water. */
  near?: "ore" | "water";
}

/** One size of a quarter (level 1, 2, 3), in the order of `GrowsDef.sizes`. */
export interface QuarterLevel {
  /** Useful blocks without any court. */
  start: number;
  /** Branches at most, and different trades at most. Absent: no limit. */
  branches?: number;
  trades?: number;
}

export type QuarterFamily = "home" | "research" | "craft" | "harvest" | "mine" | "farm" | "store";

/** What one lack does to a person, in %, when all of it is missing (half: half as much). */
export interface LackDef {
  /** A home an age behind the work (for each age, 3 at most); decor or rest missing where they live or work. */
  id: "no_current" | "old_home" | "home_decor" | "work_decor" | "home_rest" | "work_rest";
  work: number;
  walk: number;
  food: number;
}

export interface QuarterSettings {
  /** The age each rule wakes up at. */
  from: { branches: number; comfort: number; keys: number; plans: number };
  /** One decor for so many useful blocks, one seat for so many people. */
  decorPer: number;
  restPer: number;
  /** In %: the most all bonuses give, the most all lacks take, the most off the food, the most on harvest, mine and farm. */
  caps: { bonus: number; lack: number; food: number; land: number };
  lacks: LackDef[];
  /** The branches of a family, with their names, and the pairs that may share a quarter (none listed: all may). */
  branches: Partial<Record<QuarterFamily, Record<string, string>>>;
  neighbours: Partial<Record<QuarterFamily, [string, string][]>>;
  /** Blocks of one kind ordered in one gesture, how much faster planted trees come back: one number an age. */
  lots: number[];
  regrow: number[];
}

/** What the choice of a monument acts on, for the whole game (choices.ts). */
export type ChoiceOn = "arrivals" | "land" | "food" | "workshops" | "work" | "walk" | "research" | "price" | "families" | "carry" | "power" | "vials";

export interface ChoiceDef {
  id: string;
  name: string;
  text: string;
  on: ChoiceOn;
  /** In %; below 0: less. */
  n: number;
}
