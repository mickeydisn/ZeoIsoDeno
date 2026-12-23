/**
 * The scale of Iso game 2, written once: every figure and picture takes its size from here (the sheets of
 * people, animals, carts, loads and trains, and whoever draws a train or a person elsewhere, a viaduct's
 * picture for one). Everything is counted in P, the height of an inhabitant. Sheet px, as the figures are
 * drawn: a tile is 128 by 64 on the ground, and 78 px high. The buildings and the plants keep their size.
 * (The 3D game has its own scale: generator/voxelBuilding/kits/scaleTable.ts.)
 */
export const TILE_HIGH = 78;
/** An inhabitant, feet to top of head: 0.8 tile. */
export const P = 0.8 * TILE_HIGH;

/** The people are first drawn 89 px high; the factor that takes them, and what they hold, to P. */
export const PEOPLE = P / 89;

/** Height of each animal as it stands, to the top of its head, in P (a real one beside a person). */
export const ANIMAL_IN_P = { horse: 1.25, deer: 1.5, cow: 0.95, sheep: 0.65, wolf: 0.65, boar: 0.6, hen: 0.45, rabbit: 0.46 } as const;
/** Height of each animal as first drawn, px. */
export const ANIMAL_DRAWN = { horse: 93, deer: 113, cow: 75, sheep: 62, wolf: 67, boar: 54, hen: 41, rabbit: 47 } as const;
/** The horse cart and the porter. */
export const CART = 0.8, PORTER = 0.75;

/**
 * The trains: the kits as they were first drawn (stretched `TRAIN_UP` in height), then `TRAIN` in every
 * direction, a car taking 3 tiles (the rules' `carTiles`). `TRAIN_WIDE` keeps two tracks side by side apart.
 */
export const TRAIN = 1.45, TRAIN_UP = 1.35, TRAIN_WIDE = 1.06;

/** The boats of the links and the plane, times their models: the steamer about 5 tiles long, the cargo ship 7,
 *  the sailing ship stays at its 4. */
export const STEAMER = 1.35, CARGO_SHIP = 1.55, PLANE = 1.3;
/** How long the boats are drawn, in tiles. */
export const BOAT_LONG: Record<string, number> = { voilier: 3.9, peniche: 3.7, vapeur: 5, cargo: 7 };
