/**
 * What a storage (dense.ts) may grow, age by age. The tiles have an age, not the building: the storage of age N knows
 * the kinds of age N and those of every age before (storeGraph.ts), and each kind keeps the measures given here
 * wherever it stands. One unit is one module, `deep` tiles by `mod`, that makes a hall longer, gives it a wing (L, T,
 * U), leans on a hall of another kind, or starts a new one.
 */

/** Ages that have storage kinds of their own. */
export type StoreAge = 1 | 2 | 3 | 4;

export interface StoreKind {
  age: StoreAge;
  /** Tiles across a hall: its wings are as wide. */
  deep: number;
  /** Tiles one unit adds along the hall. */
  mod: number;
  /** The units a hall may count: each hall draws its own. */
  units: number[];
  /** Levels it stands, about: what is tall goes behind, seen by the camera. */
  tall: number;
  /** The layers a hall may be drawn with. The first is the kind's own, the one kept. */
  looks: string[];
}

/** By layer of the graph, the low ones first in each age. */
export const STORE_KINDS: Readonly<Record<string, StoreKind>> = {
  stock: { age: 1, deep: 2, mod: 2, units: [5, 4, 6], tall: 0, looks: ["stock"] },
  reserve: { age: 2, deep: 2, mod: 2, units: [5, 6, 4], tall: 1, looks: ["reserve"] },
  granary: { age: 2, deep: 2, mod: 3, units: [5, 4, 6], tall: 2, looks: ["granary"] },
  loft: { age: 2, deep: 2, mod: 3, units: [4, 3, 5], tall: 3, looks: ["loft"] },
  timber: { age: 3, deep: 3, mod: 3, units: [4, 5, 3], tall: 1, looks: ["timber", "carts"] },
  strong: { age: 3, deep: 3, mod: 3, units: [4, 3, 5], tall: 1, looks: ["strong"] },
  barn: { age: 3, deep: 3, mod: 4, units: [3, 4, 2], tall: 3, looks: ["barn"] },
  market: { age: 4, deep: 4, mod: 4, units: [4, 3, 5], tall: 2, looks: ["market", "archive"] },
  salt: { age: 4, deep: 4, mod: 4, units: [2, 3, 2], tall: 3, looks: ["salt"] },
  ware: { age: 4, deep: 4, mod: 5, units: [4, 3, 4], tall: 4, looks: ["ware", "wareLow"] },
};

/** Does each module of a hall draw its own look (else one look for the hall)? */
export const LOOK_BY_UNIT = ["market", "ware"];

/**
 * The roofs of the halls three and four tiles deep, by look: where the walls stop, where the ridge is, and the looks
 * that share one roof. A lower hall runs into the wall of one whose walls reach its ridge.
 */
export const STORE_ROOFS: Readonly<Record<string, { roof: string; walls: number; ridge: number }>> = {
  timber: { roof: "timber", walls: 1.12, ridge: 2.3 }, carts: { roof: "carts", walls: 0.92, ridge: 1.86 }, strong: { roof: "strong", walls: 0.94, ridge: 1.66 }, barn: { roof: "barn", walls: 1.3, ridge: 3.45 },
  market: { roof: "market", walls: 1.42, ridge: 2.95 }, archive: { roof: "market", walls: 1.42, ridge: 2.95 }, salt: { roof: "salt", walls: 0.92, ridge: 3.42 }, ware: { roof: "ware", walls: 2.9, ridge: 4.1 }, wareLow: { roof: "wareLow", walls: 1.75, ridge: 2.95 },
};

/** The width of the alleys of a quarter, by age. */
export const STORE_ALLEYS: Readonly<Record<StoreAge, number>> = { 1: 1, 2: 1, 3: 2, 4: 2 };

/** May halls of these two kinds stand wall to wall? The open stacks of age 1 never do; age 2 with age 2; ages 3 and 4. */
export const joins = (a: string, b: string): boolean => {
  const [x, y] = [STORE_KINDS[a].age, STORE_KINDS[b].age];
  return x > 2 ? y > 2 : x === 2 && y === 2;
};

/** Tiles one unit of a kind adds. */
export const unitTiles = (layer: string): number => STORE_KINDS[layer].deep * STORE_KINDS[layer].mod;
/** The kinds a storage of this age may grow. */
export const kindsUpTo = (age: number): string[] => Object.keys(STORE_KINDS).filter((k) => STORE_KINDS[k].age <= age);
