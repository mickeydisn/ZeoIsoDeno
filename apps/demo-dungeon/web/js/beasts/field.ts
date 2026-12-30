/**
 * The way to the player from every tile at once: one field of distances spread from its tile, read by all the beasts.
 * Down the field is the way to the player, up it the way out. Also what is seen in a straight line. Pure.
 */
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { type Grid, levelAt, open, stands } from "../walk.ts";

/** Ten for each tile of way, a little more along walls and cliffs; FAR: no way. */
export type Field = Int32Array;
export const FAR = 1e9;
/** What a tile against a wall costs more: one goes round things, not along them. */
const HUG = 6;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export const tileAt = (g: Grid, x: number, y: number): number => {
  const cx = Math.floor(x) - g.x, cy = Math.floor(y) - g.y;
  return cx < 0 || cy < 0 || cx >= g.w || cy >= g.h ? -1 : cy * g.w + cx;
};
export const middle = (g: Grid, i: number): { x: number; y: number } => ({ x: g.x + i % g.w + 0.5, y: g.y + Math.floor(i / g.w) + 0.5 });

/** The tile one steps to from `i`, or -1: something solid, more levels than one climbs, or a corner in the way. */
function step(g: Grid, i: number, dx: number, dy: number): number {
  const x = i % g.w + dx, y = Math.floor(i / g.w) + dy;
  if (x < 0 || y < 0 || x >= g.w || y >= g.h) return -1;
  const to = y * g.w + x, near = (n: number, o: number) => !g.solid[n] && Math.abs(g.level[n] - g.level[o]) <= (g.climb ?? 1);
  if (!near(to, i)) return -1;
  // a fence runs inside a tile, along one of its sides: it stops who leaves that way, and who comes in there
  const { walls } = g, shut = (from: number, ax: number, ay: number) => !!walls && !!(walls[from] & (ax > 0 ? 1 : ax < 0 ? 4 : ay > 0 ? 2 : 8) || walls[from + ax + ay * g.w] & (ax > 0 ? 4 : ax < 0 ? 1 : ay > 0 ? 8 : 2));
  if (walls && (dx && dy ? shut(i, dx, 0) || shut(i, 0, dy) || shut(i + dx, 0, dy) || shut(i + dy * g.w, dx, 0) : shut(i, dx, dy))) return -1;
  // across a corner: its two other tiles are walked over too, from both ends
  return dx && dy && ![i + dx, i + dy * g.w].every((n) => near(n, i) && near(n, to)) ? -1 : to;
}

/** The field about the tile of (x, y). */
export function fieldTo(g: Grid, x: number, y: number): Field {
  const cost: Field = new Int32Array(g.w * g.h).fill(FAR), from = tileAt(g, x, y);
  if (from < 0) return cost;
  // the costs of a step are small whole numbers: a ring of lists in place of a sorted queue
  const ring: number[][] = Array.from({ length: 32 }, () => []);
  cost[from] = 0, ring[0].push(from);
  for (let c = 0, left = 1; left; c++) {
    const list = ring[c % 32];
    for (const i of list) {
      left--;
      if (cost[i] !== c) continue;
      const ways = SIDES.map(([dx, dy]) => step(g, i, dx, dy)), more = ways.slice(0, 4).includes(-1) ? HUG : 0;
      ways.forEach((to, n) => {
        const next = c + (n < 4 ? 10 : 14) + more;
        if (to >= 0 && next < cost[to]) cost[to] = next, ring[next % 32].push(to), left++;
      });
    }
    list.length = 0;
  }
  return cost;
}

/** How far the way is from (x, y), in tiles. */
export function wayLeft(g: Grid, f: Field, x: number, y: number): number {
  const i = tileAt(g, x, y);
  return i < 0 || f[i] >= FAR ? Infinity : f[i] / 10;
}

/** The middle of the next tile from (x, y), down the field or `up` it; null: already there, or no way. */
export function follow(g: Grid, f: Field, x: number, y: number, up = false): { x: number; y: number } | null {
  const i = tileAt(g, x, y);
  if (i < 0 || f[i] >= FAR) return null;
  let best = -1, value = f[i];
  for (const [dx, dy] of SIDES) {
    const to = step(g, i, dx, dy);
    if (to >= 0 && f[to] < FAR && (up ? f[to] > value : f[to] < value)) best = to, value = f[to];
  }
  return best < 0 ? null : middle(g, best);
}

/** Whether a straight line at these heights (tiles) meets no wall and no ground. */
export function sees(g: Grid, a: { x: number; y: number }, ah: number, b: { x: number; y: number }, bh: number): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.25));
  for (let k = 1; k < n; k++) {
    const t = k / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    if (!open(g, x, y) || levelAt(g, x, y) * LEVEL_Z > ah + (bh - ah) * t) return false;
  }
  return true;
}

/** How far one walks straight from `a` toward `b`: its last place, and whether that is `b`. */
export function straight(g: Grid, a: { x: number; y: number }, b: { x: number; y: number }, half: number): { x: number; y: number; whole: boolean } {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.25));
  let at = { x: a.x, y: a.y };
  for (let k = 1; k <= n; k++) {
    const to = { x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n };
    if (!stands(g, at, to.x, to.y, half)) return { ...at, whole: false };
    at = to;
  }
  return { ...at, whole: true };
}

/** For each tile, how many tiles of open ground there are round it (up to `most`). */
export function roomAbout(g: Grid, most: number): Uint8Array {
  const room = new Uint8Array(g.w * g.h).fill(most);
  let edge: number[] = [];
  for (let i = 0; i < room.length; i++) if (g.solid[i] || SIDES.some(([dx, dy]) => step(g, i, dx, dy) < 0)) room[i] = 0, edge.push(i);
  for (let r = 1; r < most; r++) {
    const next: number[] = [];
    for (const i of edge) for (const [dx, dy] of SIDES) {
      const to = step(g, i, dx, dy);
      if (to >= 0 && room[to] > r) room[to] = r, next.push(to);
    }
    edge = next;
  }
  return room;
}
