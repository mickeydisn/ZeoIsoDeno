/**
 * The ground of the night, as the engine of the arenas laid it: heights, what stops one, the fence and its two gates, all in
 * tiles about the heart (a tile (x, y) goes from x to x + 1). Laid anew after each block. Pure.
 */
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { type Grid, open } from "../walk.ts";
import { BODY, FAR, Field, HALF_SIDE, SIDE } from "./field.ts";

export { BODY, HALF_SIDE, SIDE };
/** Levels one goes up or down at once, as in the other arenas. */
const CLIMB = 2;
/** Seconds of the slide of who is put out of something solid. */
export const SLIDES = 0.15;
/** Tiles from a gate where monsters appear, at most. */
const APPEAR = 14;
/** Tiles, both ends within. */
export interface Rect { x0: number; y0: number; x1: number; y1: number }
/** The tiles of what stands there, x then y. */
export type Cells = ArrayLike<number>;
export function rectOf(cells: Cells): Rect {
  const r = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let i = 0; i < cells.length; i += 2) r.x0 = Math.min(r.x0, cells[i]), r.x1 = Math.max(r.x1, cells[i]), r.y0 = Math.min(r.y0, cells[i + 1]), r.y1 = Math.max(r.y1, cells[i + 1]);
  return r;
}
/** What the engine laid, sent by its thread. */
export interface Land {
  /** The tile of its first cell, then its size. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Levels over that of the ground under the heart; `none`: nothing there. */
  level: Int16Array;
  none: number;
  solid: Uint8Array;
  /** 1: a street. */
  path: Uint8Array;
  /** The sides of each tile the fence runs along (walk.ts). */
  walls: Uint8Array;
  /** The tiles within the fence, x then y. */
  inside: number[];
  /** The middle of each gate, on the row just inside: the one of the arena, then that of its way out (higher y). */
  gates: { x: number; y: number }[];
}
export interface Gate {
  side: number;
  x: number;
  y: number;
  /** Monsters came by it. */
  open: boolean;
}

export class Ground {
  readonly level = new Int16Array(SIDE * SIDE);
  /** 1: it stops one, also where there is nothing. */
  readonly solid = new Uint8Array(SIDE * SIDE).fill(1);
  readonly walls = new Uint8Array(SIDE * SIDE);
  /** 1: a street. */
  private path = new Uint8Array(SIDE * SIDE);
  /** 1: within the fence. */
  private inner = new Uint8Array(SIDE * SIDE);
  /** 1: there is ground; the same before the last laying. */
  private there = new Uint8Array(SIDE * SIDE);
  private lay = new Uint8Array(SIDE * SIDE);
  /** As the walkers of the other games read it (walk.ts). */
  readonly grid: Grid = { x: -HALF_SIDE, y: -HALF_SIDE, w: SIDE, h: SIDE, level: this.level, solid: this.solid, walls: this.walls, climb: CLIMB };
  readonly gates: Gate[] = [];
  readonly toHeart = new Field(this.solid, this.level, this.walls, this.inner, CLIMB);
  readonly toHero = new Field(this.solid, this.level, this.walls, this.inner, CLIMB);
  private at = -1;
  private stale = true;
  private appear: ([number, number][] | null)[] = [null, null];
  /** The lengths of the fence: from (ax, ay) to (bx, by), and how high the ground is within. */
  readonly runs: { ax: number; ay: number; bx: number; by: number; z: number }[] = [];
  /** Where the heart stands. */
  heart: Rect = { x0: -1, y0: -1, x1: 1, y1: 1 };

  set(land: Land): void {
    const { level, solid, walls, inner, there } = this;
    this.lay.set(there), this.path.fill(0), level.fill(0), solid.fill(1), walls.fill(0), inner.fill(0), there.fill(0);
    for (let y = 0; y < land.h; y++) for (let x = 0; x < land.w; x++) {
      const i = this.tile(land.x + x, land.y + y), k = y * land.w + x;
      if (i < 0 || land.level[k] === land.none) continue;
      level[i] = land.level[k], solid[i] = land.solid[k], walls[i] = land.walls[k], this.path[i] = land.path[k], there[i] = 1;
    }
    for (let k = 0; k < land.inside.length; k += 2) { const i = this.tile(land.inside[k], land.inside[k + 1]); if (i >= 0) inner[i] = 1; }
    for (const [side, g] of land.gates.entries()) this.gates[side] = { side, x: g.x, y: g.y, open: this.gates[side]?.open ?? false };
    this.appear = [null, null], this.stale = true;
    this.runs.length = 0;
    for (let i = 0; i < walls.length; i++) {
      if (!walls[i]) continue;
      const x = i % SIDE - HALF_SIDE, y = Math.floor(i / SIDE) - HALF_SIDE, z = level[i] * LEVEL_Z;
      // (+x, +y, -x, -y)
      for (const [bit, ax, ay, bx, by] of [[1, 1, 0, 1, 1], [2, 0, 1, 1, 1], [4, 0, 0, 0, 1], [8, 0, 0, 1, 0]]) if (walls[i] & bit) this.runs.push({ ax: x + ax, ay: y + ay, bx: x + bx, by: y + by, z });
    }
  }
  /** Whether the ground there lay already before the last laying. */
  lain(x: number, y: number): boolean {
    const i = this.tile(x, y);
    return i >= 0 && this.lay[i] === 1;
  }
  tile(x: number, y: number): number {
    const cx = Math.floor(x) + HALF_SIDE, cy = Math.floor(y) + HALF_SIDE;
    return cx < 0 || cy < 0 || cx >= SIDE || cy >= SIDE ? -1 : cy * SIDE + cx;
  }
  stops(x: number, y: number): boolean {
    const i = this.tile(x, y);
    return i < 0 || this.solid[i] === 1;
  }
  /** Whether a street is there. */
  onPath(x: number, y: number): boolean {
    const i = this.tile(x, y);
    return i >= 0 && this.path[i] === 1;
  }
  /** Neither a tile that stops one nor the fence is there. */
  free(x: number, y: number): boolean {
    return open(this.grid, x, y);
  }
  /** Whether one at (x, y) may go to (tx, ty), a tile away at most along x or y: nothing there, no step too high, no fence. */
  step(x: number, y: number, tx: number, ty: number): boolean {
    const i = this.tile(x, y), to = this.tile(tx, ty);
    return to >= 0 && this.free(tx, ty) && (i < 0 || i === to || this.toHeart.walks(i, to));
  }
  /** Whether a body of half width `r` stands there: nothing solid, no fence and no step too high under it, and a way to the heart. */
  clear(x: number, y: number, r: number): boolean {
    if (!this.leads(x, y)) return false;
    const top = this.level[this.tile(x, y)] + CLIMB, n = Math.max(1, Math.ceil(r / 0.2));
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      const px = x + a * r / n, py = y + b * r / n;
      if (!this.free(px, py) || this.level[this.tile(px, py)] > top) return false;
    }
    return true;
  }
  /** The nearest place out of what one is in, for a body of half width `r` (a narrower one if it finds none): on the same side of
   * the fence if one is near, and where `good` takes it. Null: there is none. */
  escape(x: number, y: number, r: number, good: (x: number, y: number) => boolean = () => true): { x: number; y: number } | null {
    const side = this.within(x, y);
    for (const [wide, far, holds] of [[r, 6, true], [BODY, 6, true], [BODY, 24, false]] as const) for (let d = 0.25; d <= far; d += 0.25) {
      const n = Math.min(64, 8 + Math.floor(d * 8));
      for (let k = 0; k < n; k++) {
        const px = x + Math.cos(k * 2 * Math.PI / n) * d, py = y + Math.sin(k * 2 * Math.PI / n) * d;
        if (this.clear(px, py, wide) && (!holds || (this.within(px, py) === side && good(px, py)))) return { x: px, y: py };
      }
    }
    return null;
  }
  /** How high the ground is there, tiles; 0 under the heart. */
  height(x: number, y: number): number {
    const i = this.tile(x, y);
    return i < 0 ? 0 : this.level[i] * LEVEL_Z;
  }
  within(x: number, y: number): boolean {
    const i = this.tile(x, y);
    return i >= 0 && this.inner[i] === 1;
  }
  opens(side: number): void {
    this.gates[side].open = true;
  }
  /** The ways to the heart, if the ground changed, and to the hero, if it is on another tile. */
  spread(x: number, y: number): void {
    const from = this.tile(x, y), { heart } = this;
    if (this.stale) this.toHeart.spread(this.tile(heart.x0, heart.y0), this.tile(heart.x1, heart.y1));
    if (from >= 0 && (this.stale || from !== this.at)) this.toHero.spread(from), this.at = from;
    this.stale = false;
  }
  /** Whether the heart is come to from outside, by both gates. */
  reached(): boolean {
    this.spread(NaN, NaN);
    return this.gates.every((g) => this.leads(g.x, g.y) && this.appears(g.side).length > 0);
  }
  /** Whether one gets from there to the heart. */
  leads(x: number, y: number): boolean {
    const i = this.tile(x, y);
    return i >= 0 && !this.solid[i] && this.toHeart.way[i] < FAR;
  }
  /** Where monsters appear for a gate: outside the fence before it, on ground that leads to the heart, the farthest out first. */
  appears(side: number): [number, number][] {
    const had = this.appear[side];
    if (had) return had;
    const g = this.gates[side], out: [number, number][] = [], way = side ? 1 : -1;
    for (let y = Math.floor(g.y) - APPEAR; y <= g.y + APPEAR; y++) for (let x = Math.floor(g.x) - APPEAR; x <= g.x + APPEAR; x++) {
      if ((y + 0.5 - g.y) * way < 1 || Math.hypot(x + 0.5 - g.x, y + 0.5 - g.y) > APPEAR || !this.leads(x, y) || this.within(x, y)) continue;
      out.push([x + 0.5, y + 0.5]);
    }
    const far = (p: [number, number]) => (p[1] - g.y) * way - Math.abs(p[0] - g.x) * 0.5;
    return this.appear[side] = out.sort((a, b) => far(b) - far(a));
  }
  /** Tiles from there to the edge of the heart. */
  fromHeart(x: number, y: number): number {
    const { heart } = this;
    return Math.hypot(Math.max(0, heart.x0 - x, x - heart.x1 - 1), Math.max(0, heart.y0 - y, y - heart.y1 - 1));
  }
  /** The nearest open place to (x, y) with a way to the heart, of those `good` takes. */
  out(x: number, y: number, good: (x: number, y: number) => boolean = () => true): { x: number; y: number } {
    if (this.leads(x, y) && this.free(x, y) && good(x, y)) return { x, y };
    for (let r = 0.5; r < 24; r += 0.5) for (let k = 0; k < 16; k++) {
      const px = Math.floor(x + Math.cos(k * Math.PI / 8) * r) + 0.5, py = Math.floor(y + Math.sin(k * Math.PI / 8) * r) + 0.5;
      if (this.leads(px, py) && good(px, py)) return { x: px, y: py };
    }
    return { x, y };
  }
}
