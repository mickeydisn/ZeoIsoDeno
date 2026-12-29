/**
 * A dungeon made ready for the page: its faces (voxelBuilding/dungeonScene.ts) as the arrays of one mesh, already
 * lit and without those the fixed camera never sees, and the grid one walks on. Pure; made in packWorker.ts.
 */
import { DEFAULT_LIGHT, shadeFace, TO_CAMERA } from "@iso-engine/asset/voxelEnv/render.ts";
import type { DungeonId, DungeonRelief, DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { dungeonScene, LEVEL_Z } from "@iso-engine/generator/voxelBuilding/dungeonScene.ts";
import { type BoostSpot, dressDungeon } from "@iso-engine/generator/voxelBuilding/dungeonDressing.ts";
import { FOLK } from "./beasts/catalog.ts";
import type { Grid } from "./walk.ts";

export interface Wanted {
  id: DungeonId;
  seed: number;
  size: DungeonSize;
  relief: DungeonRelief;
}
export interface Packed {
  id: DungeonId;
  seed: number;
  size: DungeonSize;
  /** x, y, z of each corner: tiles, z up. */
  position: Float32Array;
  /** r, g, b, and 255 for what stands over the ground. */
  color: Uint8Array;
  /** The middle of its tile, the height of its ground, and when it appears (seconds). */
  tile: Float32Array;
  index: Uint32Array;
  grid: Grid;
  boosts: BoostSpot[];
  /** Before a gate, outside: where the player starts, facing +y. */
  start: { x: number; y: number };
  /** Seconds until all of it stands. */
  shown: number;
  /** The box of the whole. */
  box: { x0: number; x1: number; y0: number; y1: number };
}

type V = [number, number, number];
/** Tiles a second the dungeon appears at, from the gate on; seconds a building waits after its ground; one appearance. */
export const SPREAD = 45;
const AFTER = 0.3;
export const RISE = 0.7;
/** How high something stands at `t` (0 to 1) of its appearing: a little too high first. The same as in the shader (scene.ts). */
export const grown = (t: number): number => 1 - (1 - t) ** 2 * (1 - 1.9 * t);
/** How thick the edge of the ground is shown. */
const EDGE = 1.6;
/** A face reaching this high over its ground stands on it. */
const OVER = 0.05;
const key = (x: number, y: number) => `${x},${y}`;

function normalOf(pts: V[]): V {
  let x = 0, y = 0, z = 0;
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    x += (a[1] - b[1]) * (a[2] + b[2]), y += (a[2] - b[2]) * (a[0] + b[0]), z += (a[0] - b[0]) * (a[1] + b[1]);
  });
  const d = Math.hypot(x, y, z) || 1;
  return [x / d, y / d, z / d];
}

export function packDungeon({ id, seed, size, relief }: Wanted): Packed {
  const scene = dungeonScene(id, seed, size, relief), boosts = dressDungeon(scene, id, seed, size, FOLK[id].arms);
  const { tiles, entrances } = scene, at = new Map(tiles.map((t) => [key(t.x, t.y), t]));
  const xs = tiles.map((t) => t.x), ys = tiles.map((t) => t.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1, w = x1 - x0, h = y1 - y0;
  const grid: Grid = { x: x0, y: y0, w, h, level: new Int16Array(w * h).fill(-1), solid: new Uint8Array(w * h).fill(1) };
  for (const t of tiles) {
    const i = (t.y - y0) * w + t.x - x0;
    grid.level[i] = t.level, grid.solid[i] = t.solid ? 1 : 0;
  }
  // the first gate is the one on the side of y down (dungeonGraph.ts), two tiles along x
  const [a, b] = entrances, start = { x: (a.x + b.x + 1) / 2, y: a.y - 1.5 };

  // the ground appears from the gate on; a building all at once, when the last of its ground is there
  const far = (x: number, y: number) => Math.hypot(x + 0.5 - start.x, y + 0.5 - start.y) / SPREAD, stands = new Map<string, number>();
  for (const t of tiles) {
    if (t.solid !== "house" || stands.has(key(t.x, t.y))) continue;
    const body = [t], seen = new Set([key(t.x, t.y)]);
    for (const o of body) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = at.get(key(o.x + dx, o.y + dy));
        if (n?.solid === "house" && !seen.has(key(n.x, n.y))) seen.add(key(n.x, n.y)), body.push(n);
      }
    }
    const when = Math.max(...body.map((o) => far(o.x, o.y)));
    for (const k of seen) stands.set(k, when);
  }

  const position: number[] = [], color: number[] = [], tile: number[] = [], index: number[] = [];
  let shown = 0;
  const add = (pts: V[], rgb: V, x: number, y: number, base: number, up: boolean) => {
    const n = normalOf(pts);
    if (n[0] * TO_CAMERA[0] + n[1] * TO_CAMERA[1] + n[2] * TO_CAMERA[2] <= 1e-9) return;
    const lit = shadeFace(rgb, n, DEFAULT_LIGHT), first = position.length / 3;
    const born = up ? (stands.get(key(x, y)) ?? far(x, y)) + AFTER : far(x, y);
    shown = Math.max(shown, born + RISE);
    for (const p of pts) {
      position.push(p[0] + x + 0.5, p[1] + y + 0.5, p[2]);
      color.push(...lit.map((c) => Math.round(c * 255)), up ? 255 : 0);
      tile.push(x + 0.5, y + 0.5, base, born);
    }
    for (let i = 1; i < pts.length - 1; i++) index.push(first, first + i, first + i + 1);
  };
  for (const t of tiles) {
    const base = t.level * LEVEL_Z;
    for (const f of t.faces) add(f.pts as V[], f.color as V, t.x, t.y, base, Math.max(...f.pts.map((p) => p[2])) > base + OVER);
    // the edge of the ground, on the two sides seen
    const [r, g, b] = t.faces[0]?.color ?? [0.4, 0.4, 0.4], top = base - 0.02, dark = (k: number): V => [r * k, g * k, b * k];
    for (const [dx, k] of [[true, 0.62], [false, 0.7]] as const) {
      if (at.has(dx ? key(t.x - 1, t.y) : key(t.x, t.y - 1))) continue;
      const [p, q]: [number, number][] = dx ? [[-0.5, 0.5], [-0.5, -0.5]] : [[-0.5, -0.5], [0.5, -0.5]];
      add([[...p, top - EDGE], [...q, top - EDGE], [...q, top], [...p, top]], dark(k), t.x, t.y, base, false);
    }
  }
  return { id, seed, size, position: new Float32Array(position), color: new Uint8Array(color), tile: new Float32Array(tile), index: new Uint32Array(index), grid, boosts, start, shown, box: { x0, x1, y0, y1 } };
}
