/**
 * The walls of « Le Rempart »: a middle that stones come to, and one to five tiles on each side of it, in one of four ways.
 * They strike nobody: they bar the way. Each tile wears, and is mended or built again as long as stones come: the more tiles, the more stones. What is in the way stops them. Pure.
 */
import { clash, groundOf } from "../foundry/ground.ts";
import { CLEAR, type Plant } from "../foundry/types.ts";

export type Axis = 0 | 1 | 2 | 3;
/** Along x, along y, and the two slants. */
export const AXES: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [1, 1], [1, -1]];
/** Most tiles on each side, and how many a new wall has; all of them; the place of the middle among them. */
export const ARM = 5, FIRST_ARM = 3, LONG = 2 * ARM + 1, MID = ARM;
/** From the middle outward: the order it grows in. */
export const OUTWARD: readonly number[] = Array.from({ length: LONG }, (_, i) => i).sort((a, b) => Math.abs(a - MID) - Math.abs(b - MID) || a - b);
export const WALL = {
  name: "Mur", says: "Barre la route, sans attaquer. Chaque bloc s’use : plus il est long, plus il lui faut de pierres", color: "#e9dfc6", cost: 30, wave: 0, eats: 2,
  /** The life of a whole tile of it; what one stone laid gives back; seconds from a stone to the next. */
  life: 120, heals: 30, every: 0.4,
  /** What each tile of it loses in a second: one parcel of stones a minute makes up for it. */
  wears: 1.5,
  /** Stones one parcel gives, and how many it holds. */
  fills: 3, holds: 12,
} as const;
/** Parcels a minute a wall of so many tiles needs to stay whole. */
export const needOf = (tiles: number): number => tiles * WALL.wears * 60 / (WALL.heals * WALL.fills);
/** Seconds between two blows of a monster on a wall; how near to the next tile it stops, of a tile. */
export const BLOW = 0.8, STOP = 0.35;

/** From a tile to the one beside it, slants too: no fence between, no step too high. */
function joined(p: Plant, a: number, dx: number, dy: number): number {
  const { w, h, level, walls } = p.grid, x = a % w, y = Math.floor(a / w);
  if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) return -1;
  const to = a + dx + dy * w, side = (c: number, i: number, j: number) => {
    const bit = i > 0 ? 1 : j > 0 ? 2 : i < 0 ? 4 : 8, back = bit < 4 ? bit * 4 : bit / 4, n = c + i + j * w;
    return !walls || !(walls[c] & bit || walls[n] & back);
  };
  if (level[to] < 0 || Math.abs(level[to] - level[a]) > 2) return -1;
  if (!dx || !dy) return side(a, dx, dy) ? to : -1;
  return (side(a, dx, 0) && side(a + dx, 0, dy)) || (side(a, 0, dy) && side(a + dy * w, dx, 0)) ? to : -1;
}
/** Its tiles, `arm` on each side at most, from one end to the other; -1: something is in the way, there or before. `taken`: another wall stands there. */
export function planOf(p: Plant, cell: number, axis: Axis, arm: number, taken: (c: number) => boolean): number[] {
  const found = Array<number>(LONG).fill(-1), [dx, dy] = AXES[axis];
  found[MID] = cell;
  for (const way of [-1, 1]) {
    for (let n = 1, at = cell; n <= arm; n++) {
      at = joined(p, at, dx * way, dy * way);
      if (at < 0 || p.grid.solid[at] || p.house.has(at) || p.portAt.has(at) || taken(at) || clash(p, at, groundOf(p, at), groundOf(p, at) + CLEAR - 1)) break;
      found[MID + n * way] = at;
    }
  }
  return found;
}
