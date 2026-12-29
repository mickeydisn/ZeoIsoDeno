/** Walking in a dungeon: tiles that stop, steps of one level, sliding along what stops. Pure. */

export interface Grid {
  /** The tile of its first cell, then its size. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The level of each tile; -1: nothing there. */
  level: Int16Array;
  /** 1: it stops a walker (also where there is nothing). */
  solid: Uint8Array;
}
/** Half the width of the player, tiles; under 0.5, so that the middle of an open tile always holds one. */
export const HALF = 0.26;
/** Longest move made at once, tiles: never through a wall. */
const HOP = 0.2;

const cellOf = (g: Grid, x: number, y: number): number => {
  const cx = Math.floor(x) - g.x, cy = Math.floor(y) - g.y;
  return cx < 0 || cy < 0 || cx >= g.w || cy >= g.h ? -1 : cy * g.w + cx;
};
export const levelAt = (g: Grid, x: number, y: number): number => g.level[cellOf(g, x, y)] ?? -1;
export const open = (g: Grid, x: number, y: number): boolean => {
  const i = cellOf(g, x, y);
  return i >= 0 && !g.solid[i];
};

/** Whether somebody at `from` may stand at (x, y): nothing solid under them, one level at most between the two. */
export function stands(g: Grid, from: { x: number; y: number }, x: number, y: number, half = HALF): boolean {
  const level = levelAt(g, x, y);
  if (Math.abs(level - levelAt(g, from.x, from.y)) > 1) return false;
  for (const a of [-half, half]) for (const b of [-half, half]) if (!open(g, x + a, y + b) || levelAt(g, x + a, y + b) > level + 1) return false;
  return true;
}

/** Where a move leads: along x and along y apart, so that one slides along a wall. */
export function walk(g: Grid, at: { x: number; y: number }, dx: number, dy: number, half = HALF): { x: number; y: number } {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / HOP)), to = { x: at.x, y: at.y };
  for (let i = 0; i < n; i++) {
    if (stands(g, to, to.x + dx / n, to.y, half)) to.x += dx / n;
    if (stands(g, to, to.x, to.y + dy / n, half)) to.y += dy / n;
  }
  return to;
}

/** A direction on the screen (x right, y up) as one on the ground, of the same strength. */
export const onGround = (sx: number, sy: number): [number, number] => [(sx + sy) * Math.SQRT1_2, (sy - sx) * Math.SQRT1_2];
