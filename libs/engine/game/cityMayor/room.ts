/**
 * May a quarter still reach its MEDIUM size (`grows.sizes[1]`)? No rectangle is kept for that: the ground it lacks may
 * be anywhere about it, within its reach, as long as no other quarter needs the same tiles. Pure.
 */
import { keyOf, type Tile } from "../streets/tiles.ts";
import { EWSN } from "../../core/sides.ts";

/** Tiles a quarter of each sort covers at its medium size (measured with the generator on played cities), and how far it reaches. */
const MEDIUM: Record<string, [tiles: number, reach: number]> = {
  grow_home1: [170, 15], grow_research1: [230, 12], grow_harvest1: [320, 12], grow_craft1: [120, 12], grow_store1: [190, 12], grow_home2: [230, 16],
  grow_research2: [310, 15], grow_craft2: [310, 16], grow_store2: [310, 15], grow_farm2: [340, 16],
};
const ELSE: [number, number] = [310, 16];
/** Ground counted for each tile needed: the generator cannot use every corner, and streets come after. */
export const SLACK = 1.3;

/** What a quarter still has to take: `from`, its tiles; no tile farther than `reach` from its start. */
export interface Claim extends Tile {
  reach: number;
  need: number;
  from: readonly Tile[];
}

/** The claim of a quarter of `build` whose tiles are `from` (absent: a new one); `grown`: it has its medium size already. */
export function claimOf(build: string, at: Tile, from: readonly Tile[] = [at], grown = false): Claim {
  const [tiles, reach] = MEDIUM[build] ?? ELSE;
  // a quarter of mines lies where its deposits are
  const need = grown || build.startsWith("grow_mine") ? 0 : Math.max(0, Math.round(SLACK * tiles) - from.length);
  return { x: at.x, y: at.y, reach, need, from };
}

/** Each claim takes a tile in turn, from its own outward, never one of another: which of them get all they need. */
function share(claims: readonly Claim[], open: (x: number, y: number, of: Claim) => boolean, taken = new Set<string>()): boolean[] {
  const lists = claims.map((c) => {
    const seen = new Set<string>(), queue: Tile[] = [], add = ({ x, y }: Tile) => {
      for (const [dx, dy] of EWSN) {
        const t = { x: x + dx, y: y + dy }, k = keyOf(t.x, t.y);
        if (!seen.has(k) && Math.abs(t.x - c.x) <= c.reach && Math.abs(t.y - c.y) <= c.reach) seen.add(k), queue.push(t);
      }
    };
    if (c.need) c.from.forEach(add);
    return { c, queue, add, next: 0, left: c.need };
  });
  for (let live = lists.filter((l) => l.left); live.length;) {
    live = live.filter((l) => {
      while (l.next < l.queue.length) {
        const t = l.queue[l.next++], k = keyOf(t.x, t.y);
        if (taken.has(k) || !open(t.x, t.y, l.c)) continue;
        taken.add(k), l.add(t);
        return --l.left > 0;
      }
      return false;
    });
  }
  return lists.map((l) => !l.left);
}

/** The tiles the quarters that stand still have to take: no street and no lone building there. */
export function reservedOf(claims: readonly Claim[], open: (x: number, y: number, of: Claim) => boolean): Set<string> {
  const out = new Set<string>();
  share(claims.filter((c) => c.need), open, out);
  return out;
}

/** May a quarter grow there beside the streets? It takes no tile of one, nor the tile that touches it (growing.ts, `growCauses`). */
export const offStreets = (street: (k: string) => boolean, x: number, y: number): boolean =>
  !street(keyOf(x, y)) && !street(keyOf(x + 1, y)) && !street(keyOf(x - 1, y)) && !street(keyOf(x, y + 1)) && !street(keyOf(x, y - 1));

/** With the quarter `add`, does it find its medium size, and does every quarter about it that found it still do? */
export function leavesRoom(standing: readonly Claim[], add: Claim, open: (x: number, y: number, of: Claim) => boolean): boolean {
  const near = standing.filter((c) => c.need && Math.max(Math.abs(c.x - add.x), Math.abs(c.y - add.y)) <= c.reach + add.reach);
  const now = share([...near, add], open);
  if (!now.at(-1)) return false;
  if (now.every(Boolean)) return true;
  const was = share(near, open);
  return was.every((ok, i) => !ok || now[i]);
}
