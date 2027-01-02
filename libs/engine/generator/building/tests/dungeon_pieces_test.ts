import { assert } from "jsr:@std/assert";
import { modelFaces } from "../../../asset/voxelEnv/stylize.ts";
import { dungeonPieces } from "../../voxelBuilding/places/dungeonCatalogue.ts";
import { DUNGEON_PALETTE, DUNGEON_STYLES } from "../../voxelBuilding/kits/dungeons/dungeons.ts";
import { subRng } from "../../../asset/voxelEnv/params.ts";
import { DUNGEONS, type DungeonId } from "../grow/dungeons/dungeonGraph.ts";

/** How far eaves, horns and rubble may hang past a tile of the footprint. */
const EAVE = 0.3;

Deno.test("dungeon pieces: on their own tiles, every colour in the palette", () => {
  for (const id of Object.keys(DUNGEONS) as DungeonId[]) {
    for (const p of dungeonPieces(id)) {
      for (let seed = 0; seed < 20; seed++) {
        for (const { prims, x, y, a = 0 } of p.draw(seed)) {
          const c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
          for (const f of modelFaces(prims)) {
            assert(f.role in DUNGEON_PALETTE, `${p.id}: unknown role ${f.role}`);
            for (const [u, v] of f.pts) {
              const px = u * c - v * s + x, py = u * s + v * c + y;
              const out = Math.min(...p.tiles.map(([tx, ty]) => Math.max(tx - px, px - tx - 1, ty - py, py - ty - 1, 0)));
              assert(out <= EAVE, `${p.id} seed ${seed}: ${f.role} ${out.toFixed(2)} outside`);
            }
          }
        }
      }
    }
    // what lies on the ground, too
    for (let i = 0; i < 60; i++) for (const f of modelFaces(DUNGEON_STYLES[id].litter(subRng(i, "litter")))) assert(f.role in DUNGEON_PALETTE, `${id} litter: unknown role ${f.role}`);
  }
});
