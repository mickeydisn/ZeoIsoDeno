/** Where the relic of a place lies. Pure. */
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { FAR, fieldTo, middle, roomAbout } from "../beasts/field.ts";
import type { Grid } from "../walk.ts";

export interface Spot { x: number; y: number; z: number }

/** A nook one can walk to, far from the start: against walls, never on the way of all. Null: no room for it. */
export function relicSpot(grid: Grid, start: { x: number; y: number }, seed: number): Spot | null {
  const way = fieldTo(grid, start.x, start.y), room = roomAbout(grid, 3), rng = subRng(seed, "relic"), all: { i: number; worth: number }[] = [];
  let most = 0;
  way.forEach((c) => { if (c < FAR) most = Math.max(most, c); });
  way.forEach((c, i) => {
    if (c >= FAR || c < most * 0.45) return;
    const x = i % grid.w, y = Math.floor(i / grid.w);
    // the more it is shut in, the better; not at the very edge of the land
    let walls = 0, edge = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const n = (y + dy) * grid.w + x + dx;
      if (x + dx < 0 || y + dy < 0 || x + dx >= grid.w || y + dy >= grid.h || grid.level[n] < 0) edge++;
      else if (grid.solid[n]) walls++;
    }
    all.push({ i, worth: Math.min(4, walls) - edge * 2 - room[i] * 0.5 + rng() * 1.5 });
  });
  const best = all.reduce((a, b) => b.worth > a.worth ? b : a, all[0]);
  return best ? { ...middle(grid, best.i), z: grid.level[best.i] * LEVEL_Z } : null;
}
