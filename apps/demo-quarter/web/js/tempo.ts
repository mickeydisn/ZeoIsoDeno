/** How fast a quarter goes up: slowly for its first pieces, faster and faster as it grows. Pure. */

/** Seconds a piece takes to be built in the game (libs/engine/generator/building/growEffect). */
export const PLANNED = 1.15;
/** Seconds, for an empty quarter and for a full one. */
const BUILD = [0.6, 0.2], WAIT = [0.3, 0.05];

/** Seconds a piece takes to be built, and seconds before the next one. */
export function tempo({ done, max }: { done: number; max: number }): { build: number; wait: number } {
  const share = Math.min(1, done / max), at = ([from, to]: number[]) => from * (to / from) ** share;
  return { build: at(BUILD), wait: at(WAIT) };
}
