/**
 * The view turned by quarter turns (0..3): the world is drawn as if it had been turned, +x going to +y. Only what is
 * drawn turns, never what the rules keep. Turn 0 is the world itself. Pure.
 */
const quarter = (turn: number): number => ((turn % 4) + 4) % 4;

/** A point of the land -> the same point in the turned view. `-turn` goes back. */
export function turnPoint(turn: number, x: number, y: number): [number, number] {
  const t = quarter(turn);
  return t === 0 ? [x, y] : t === 1 ? [-y, x] : t === 2 ? [-x, -y] : [y, -x];
}

/** A footprint of w x h tiles with its smallest corner at (x, y). */
export function turnRect(turn: number, x: number, y: number, w: number, h: number): { x: number; y: number; w: number; h: number } {
  const t = quarter(turn);
  if (t === 0) return { x, y, w, h };
  if (t === 1) return { x: -y - h, y: x, w: h, h: w };
  if (t === 2) return { x: -x - w, y: -y - h, w, h };
  return { x: y, y: -x - w, w: h, h: w };
}

/** A tile. */
export function turnTile(turn: number, x: number, y: number): [number, number] {
  const r = turnRect(turn, x, y, 1, 1);
  return [r.x, r.y];
}

/** The eight directions, from +x turning towards +y. */
const DIRS = ["NE", "N", "NW", "W", "SW", "S", "SE", "E"] as const;
export type TurnDir = typeof DIRS[number];
export const turnedDir = (turn: number, dir: TurnDir): TurnDir => DIRS[(DIRS.indexOf(dir) + 2 * quarter(turn)) % 8];

/** Side bits of a tile (NE 1, NW 2, SW 4, SE 8). */
export function turnSides(turn: number, bits: number): number {
  const t = quarter(turn);
  return ((bits << t) | (bits >> (4 - t))) & 15;
}

/** The whole name of a sheet picture, `<label>_<DIR>[_<frame>][#<filter>]`, seen turned. */
export const turnedName = (turn: number, name: string): string =>
  quarter(turn) ? name.replace(/_(NE|NW|SE|SW|N|E|S|W)(?=(_\d+)?(#|$))/, (_, dir: TurnDir) => `_${turnedDir(turn, dir)}`) : name;
