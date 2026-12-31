/**
 * What hides a point of the air: the map of the shadows (tops.ts) tells how high the walls, the crowns and the hills are,
 * so a flake or a firefly behind them is not drawn, and one that falls stops on the roof.
 */
import { ISO_TILE_STEP_Y as SY } from "@iso-engine/iso/placement.ts";
import { LEVEL_PX } from "@iso-engine/iso/view.ts";
import type { Tops } from "./tops.ts";

/** Levels the eye goes up for each tile it comes nearer: both are the same place of the screen. */
const RISE = 2 * SY / LEVEL_PX;
/** A part of the map covered less than this lets all be seen; levels a thing may sink in what it touches. */
const THIN = 0.4, TOUCH = 0.3;

/** The highest level of the ground of a map. */
const peaks = new WeakMap<Float32Array, number>();
function peak({ levels }: Tops): number {
  let top = peaks.get(levels);
  if (top === undefined) {
    top = -Infinity;
    for (const l of levels) if (l > top) top = l;
    peaks.set(levels, top);
  }
  return top;
}

/** Is (x, y) at level `z` in sight? Off the map, or without one, it is. */
export function inSight(t: Tops | null, x: number, y: number, z: number): boolean {
  if (!t?.side) return true;
  const parts = t.n / t.side, step = 1 / parts, most = Math.max(peak(t), t.highest - t.base);
  let X = x - t.x, Y = y - t.y, up = z - t.base + TOUCH;
  for (; up < most; X -= step, Y -= step, up += RISE * step) {
    if (X < 0 || Y < 0 || X >= t.side || Y >= t.side) return true;
    if (up < t.levels[Math.floor(Y) * t.side + Math.floor(X)]) return false;
    const at = Math.floor(Y * parts) * t.n + Math.floor(X * parts), part = t.heights[at * 2 + 1];
    if (part > THIN && up < t.heights[at * 2] / part && up > t.feet[at] / part) return false;
  }
  return true;
}

/** The part of a round light in sight, 0 to 1. `r`: how wide it is, tiles. */
export function partInSight(t: Tops | null, x: number, y: number, z: number, r: number): number {
  if (!t?.side) return 1;
  let seen = 0;
  for (let i = 0; i < SIDES.length; i++) {
    const [across, up] = SIDES[i];
    if (inSight(t, x + across * r, y - across * r, z + up * r * RISE)) seen++;
  }
  return seen / SIDES.length;
}
const SIDES = [[0, 0], [0.5, 0], [-0.5, 0], [1, 0.3], [-1, -0.3], [0, 0.6], [0, -0.6], [0.4, 0.4]] as const;

/** The level what falls at (x, y) lands on: a roof, a crown, else the ground; null: off the map. */
export function landing(t: Tops | null, x: number, y: number): number | null {
  const X = t ? x - t.x : -1, Y = t ? y - t.y : -1;
  if (!t || X < 0 || Y < 0 || X >= t.side || Y >= t.side) return null;
  const parts = t.n / t.side, at = Math.floor(Y * parts) * t.n + Math.floor(X * parts), part = t.heights[at * 2 + 1], ground = t.levels[Math.floor(Y) * t.side + Math.floor(X)];
  return t.base + (part > THIN ? Math.max(ground, t.heights[at * 2] / part) : ground);
}
