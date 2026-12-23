/**
 * Help around placing a building, pure: is a path near (only a warning, placing is never refused for that),
 * and which tiles would link two buildings by a path ("the same one next to it").
 */
import { isBelt } from "./roads.ts";
import { tileKey } from "./graph.ts";
import type { BuildDef, GameState, Point } from "./types.ts";

/** A path this many tiles from a building (or closer) counts as near. */
export const PATH_NEAR = 2;
/** The longest path `linkTiles` draws by itself. */
export const LINK_MAX = 24;

const SIDES: readonly Point[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

/** Should the player be told that no path is near these cells? Never for decoration. */
export function noPathNear(s: GameState, def: BuildDef, cells: readonly Point[], reach = PATH_NEAR): boolean {
  if (def.role === "decor") return false;
  for (const c of cells) {
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dy = -reach; dy <= reach; dy++) {
        const kind = s.paths[tileKey(c.x + dx, c.y + dy)];
        if (kind && !isBelt(kind)) return false;
      }
    }
  }
  return true;
}

/**
 * The shortest run of tiles (side by side) from next to `from` to next to `to`, going only where `free` says yes.
 * Tiles already path cost nothing to the player but are part of the way. Null: no way within `max` tiles.
 */
export function linkTiles(from: readonly Point[], to: readonly Point[], free: (p: Point) => boolean, max = LINK_MAX): Point[] | null {
  const built = new Set([...from, ...to].map((c) => tileKey(c.x, c.y)));
  const around = (cells: readonly Point[]) => cells.flatMap((c) => SIDES.map((d) => ({ x: c.x + d.x, y: c.y + d.y })));
  const goal = new Set(around(to).map((p) => tileKey(p.x, p.y)));
  const before = new Map<string, Point | null>();
  let ring: Point[] = [];
  const reach = (p: Point, prev: Point | null) => {
    const k = tileKey(p.x, p.y);
    if (before.has(k) || built.has(k) || !free(p)) return;
    before.set(k, prev);
    ring.push(p);
  };
  for (const p of around(from)) reach(p, null);
  for (let length = 1; length <= max && ring.length; length++) {
    const here = ring;
    ring = [];
    const end = here.find((p) => goal.has(tileKey(p.x, p.y)));
    if (end) {
      const way: Point[] = [];
      for (let p: Point | null = end; p; p = before.get(tileKey(p.x, p.y)) ?? null) way.unshift(p);
      return way;
    }
    for (const p of here) for (const d of SIDES) reach({ x: p.x + d.x, y: p.y + d.y }, p);
  }
  return null;
}
