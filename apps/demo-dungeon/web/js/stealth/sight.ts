/** What a guard covers is flat, at the height of its eyes: a wall, or ground higher than that, cuts it. The rules and the picture read the same. Pure. */
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import type { Spot } from "../beasts/arena.ts";
import { type Grid, levelAt, open } from "../walk.ts";

const HOP = 0.2, FINER = 5;
/** Tiles from there, that way, to what stops it, `reach` at most; `skip`: tiles that never do, out of what it stands on. */
export function beam(g: Grid, from: Spot, eye: number, angle: number, reach: number, skip = 0): number {
  const c = Math.cos(angle), s = Math.sin(angle);
  const stops = (d: number) => !open(g, from.x + c * d, from.y + s * d) || levelAt(g, from.x + c * d, from.y + s * d) * LEVEL_Z > eye;
  for (let d = skip; d < reach + HOP; d += HOP) {
    const at = Math.min(d, reach);
    if (!stops(at)) continue;
    // the very edge of it: the shape is straight along a wall
    let low = Math.max(skip, at - HOP), high = at;
    for (let i = 0; i < FINER; i++) stops((low + high) / 2) ? high = (low + high) / 2 : low = (low + high) / 2;
    return low;
  }
  return reach;
}
