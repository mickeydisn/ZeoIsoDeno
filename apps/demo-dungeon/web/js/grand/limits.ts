import { type ArenaSize, sizeOf } from "../decks/types.ts";

/** All the numbers that keep the arena from a mess, in one table (ARENAS.md 4). With all at once, each game is lighter than alone. */
export const LIMITS = {
  /** Awake at once: monsters; houses on fire. Things that ask for the hero near it at once, and the tiles that are near. */
  monsters: 10, fires: 2, asking: 3, near: 9,
  /** Built at most: nests and monsters of each; guards and at one post; look-outs; things to take; sleepers in a house and in all; shy ones; fires timed; orders, and parcels of one. */
  nests: 3, perNest: 2, waves: 4, guards: 3, post: 2, outs: 1, loot: 4, sleep: 5, guests: 16, hides: 3, burns: 4, orders: 3, parcels: 2,
  /** What helps, at the blocks: hearts, weapons, boosts. */
  hearts: 2, arms: 2, charms: 2,
  /** Seconds a fire waits when there is no room for it. */
  wait: 5,
  /** Seconds before the next fire or band when nothing goes on, with one goal left to do; with two. */
  soon: [3, 10],
};
export type Limits = typeof LIMITS;
/** A larger arena has more of all, but no more at once about the hero: what is there is farther apart. */
const MORE: Record<ArenaSize, Partial<Limits>> = {
  small: {},
  medium: { monsters: 12, nests: 5, guards: 5, outs: 2, loot: 6, guests: 24, hides: 5, burns: 6, orders: 4, hearts: 4, arms: 3, charms: 3 },
  large: { monsters: 14, fires: 3, nests: 7, waves: 3, guards: 8, outs: 3, loot: 8, guests: 32, hides: 7, burns: 8, orders: 6, hearts: 6, arms: 4, charms: 4 },
};
export const limitsOf = (blocks: number): Limits => ({ ...LIMITS, ...MORE[sizeOf(blocks)] });
