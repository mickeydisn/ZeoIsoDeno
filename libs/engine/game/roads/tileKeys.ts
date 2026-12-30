/** The tiles as texts, "x,y": each text, its place and its four neighbours are made once, however often they are asked for. Pure. */

import { NESW } from "../../core/sides.ts";

/** N, E, S, W. */
export const SIDES: readonly [number, number][] = NESW;

/** The texts of the tiles this near to the start are kept; those farther are made anew. */
const NEAR = 256, WIDE = 2 * NEAR, texts: string[] = [];
export function key(x: number, y: number): string {
  if ((x | 0) !== x || (y | 0) !== y || x < -NEAR || x >= NEAR || y < -NEAR || y >= NEAR) return `${x},${y}`;
  if (!texts.length) for (let i = 0; i < WIDE * WIDE; i++) texts.push("");
  return texts[(y + NEAR) * WIDE + x + NEAR] ||= `${x},${y}`;
}
const known = new Map<string, [number, number]>();
/** The place of a key. Never write into it: each is made once (they are read hundreds of thousands of times). */
export const spot = (k: string): [number, number] => {
  let at = known.get(k);
  if (!at) known.set(k, at = k.split(",").map(Number) as [number, number]);
  return at;
};
const besides = new Map<string, readonly string[]>();
/** The four tiles beside one, N, E, S, W: made once too. */
export const around = (k: string): readonly string[] => {
  let by = besides.get(k);
  if (!by) {
    const [x, y] = spot(k);
    besides.set(k, by = SIDES.map(([dx, dy]) => key(x + dx, y + dy)));
  }
  return by;
};
const rounds = new Map<string, readonly string[]>();
/** A tile and the eight about it, column by column: made once too. */
export const nine = (k: string): readonly string[] => {
  let by = rounds.get(k);
  if (!by) {
    const [x, y] = spot(k);
    rounds.set(k, by = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => key(x + i, y + j))));
  }
  return by;
};
