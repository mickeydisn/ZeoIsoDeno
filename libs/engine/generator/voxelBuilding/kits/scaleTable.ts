/**
 * One scale for the whole world, counted in P, the height of an inhabitant (feet to top of head).
 * Compact on purpose: the game is seen from above; nothing may look absurd beside a person.
 * The kits take their sizes from here (see SCALE.md beside this file).
 */

/** The height of an inhabitant in tiles: the player is drawn 0.6 tile high, the crowd the same. */
export const P = 0.6;

/** Heights and lengths in P. */
export const IN_P = {
  door: 1.15, storey: 1.35, shopStorey: 1.6, hut: 1.9, cabin: 2.2, streetLamp: 2.3, bench: 0.45, table: 0.5, horseHead: 1.05, carriage: 1.5, barrow: 1.3,
  streetTreeMin: 3, streetTreeMax: 4, forestTreeMin: 4, forestTreeMax: 6,
  railGauge: 0.8, wagonTop: 1.7, wagonLength: 4, engineChimneyTop: 2.3, engineLength: 5.5, platform: 0.35, capsule: 2,
} as const;

/** The same sizes in tiles. */
export const SIZE = Object.fromEntries(Object.entries(IN_P).map(([k, v]) => [k, +(v * P).toFixed(3)])) as Record<keyof typeof IN_P, number>;
