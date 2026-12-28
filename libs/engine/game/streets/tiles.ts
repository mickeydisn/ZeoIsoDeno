/** Tiles of the streets: keys, sets, and the ground a street asks about. Pure. */
export interface Tile {
  x: number;
  y: number;
}

/** What a street needs to know of the ground. */
export interface StreetGround {
  /** May a street be laid here? (dry, nothing built, no room kept for a building) */
  free(x: number, y: number): boolean;
  level(x: number, y: number): number;
  /** Water, which a bridge may cross. Absent: none. */
  water?(x: number, y: number): boolean;
}

export const keyOf = (x: number, y: number): string => `${x},${y}`;
export const tileOf = (k: string): Tile => {
  const i = k.indexOf(",");
  return { x: Number(k.slice(0, i)), y: Number(k.slice(i + 1)) };
};
export const far = (a: Tile, b: Tile): number => Math.hypot(a.x - b.x, a.y - b.y);

export const AROUND: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];

export const middleOf = (cells: readonly Tile[]): Tile => ({ x: cells.reduce((n, c) => n + c.x, 0) / cells.length, y: cells.reduce((n, c) => n + c.y, 0) / cells.length });
/** The direction from `a` to `b`, and the angle between two directions. */
export const angle = (a: Tile, b: Tile): number => Math.atan2(b.y - a.y, b.x - a.x);
export const between = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
