import { assert } from "jsr:@std/assert";
import { groundAround, REACH } from "../../../game/land/groundSets.ts";
import { dungeonLayout, DUNGEONS, type DungeonId } from "../grow/dungeons/dungeonGraph.ts";
import { OUTPOSTS } from "../grow/outposts/outpostConfig.ts";
import { dungeonScene } from "../../voxelBuilding/places/dungeonScene.ts";
import { outpostScene } from "../../voxelBuilding/places/outpostScene.ts";
import { seeds } from "./seeds.ts";

/** Every tile as near as REACH to one of `cells`. */
function ring(cells: readonly (readonly [number, number])[]): string[] {
  const r = Math.floor(REACH), out = new Set<string>();
  for (const [x, y] of cells) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) if (Math.hypot(dx, dy) <= REACH) out.add(`${x + dx},${y + dy}`);
  }
  return [...out];
}

Deno.test("ground: no tile is left uncoloured in and round the fence of an outpost", () => {
  for (const people of Object.keys(OUTPOSTS)) {
    for (const seed of [7]) {
      const cells = outpostScene(people, seed, 1).tiles.map((t) => [t.x, t.y] as const);
      const painted = new Set(groundAround(people, seed, cells).map(([x, y]) => `${x},${y}`));
      for (const k of ring(cells)) assert(painted.has(k), `${people} ${seed}: bare at ${k}`);
    }
  }
});

Deno.test("ground: every tile of a dungeon and round its fence has its flat ground, with no step at the fence", () => {
  for (const id of Object.keys(DUNGEONS) as DungeonId[]) {
    for (const seed of seeds(1, 2)) {
      const o = dungeonLayout(id, seed), ox = Math.floor(o.w / 2), oy = Math.floor(o.h / 2);
      const tiles = new Map(dungeonScene(id, seed).tiles.map((t) => [`${t.x + ox},${t.y + oy}`, t]));
      for (const k of ring(o.ground)) {
        const t = tiles.get(k);
        // a face flat over the whole tile
        const whole = t?.faces.some((f) => f.pts.length === 4 && f.pts.every((p) => Math.abs(Math.abs(p[0]) - 0.5) < 1e-6 && Math.abs(Math.abs(p[1]) - 0.5) < 1e-6 && Math.abs(p[2] - f.pts[0][2]) < 1e-6));
        assert(whole, `${id} ${seed}: bare at ${k}`);
      }
    }
  }
});
