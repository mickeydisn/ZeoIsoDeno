/** The land of the trial of the network, before any earthwork: a river, and a hill the railway must cross. */

/** The level the worker's land is drawn at around here. */
export const BASE = 150;

export const water = (x: number, _y: number): boolean => x === -9 || x === -8;

export function natural(x: number, y: number): number {
  if (water(x, y)) return -1;
  // the hill stops short of the loops of the plain
  return y < 11 ? Math.round(4 * Math.exp(-(((x - 8) / 3.2) ** 2))) : 0;
}
