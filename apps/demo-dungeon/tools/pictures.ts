/**
 * The pictures of the home panel, to make again when the drawings of the dungeons change:
 *   deno run -A --no-check --no-lock --config deno.json apps/demo-dungeon/tools/pictures.ts [ids,…]
 */
import { DUNGEONS } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { dungeonPicture } from "@iso-engine/generator/voxelBuilding/dungeonScene.ts";
import { encodePng } from "@iso-engine/raster/png.ts";

for (const id of Deno.args[0]?.split(",") ?? Object.keys(DUNGEONS)) {
  const { raster } = dungeonPicture(id, 3, 560, "small");
  await Deno.writeFile(new URL(`../web/img/${id}.png`, import.meta.url), await encodePng(raster));
  console.log(id, raster.width, raster.height);
}
