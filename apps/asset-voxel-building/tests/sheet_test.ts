/** The iso sheet of a building: the game's cell for 1 x 1, larger cells for larger ones, nothing cut, 4 directions. */
import { assert, assertEquals } from "jsr:@std/assert";
import { singleSheet } from "../../../libs/engine/generator/voxelBuilding/singleSheet.ts";
import { footprintSize, placeableFaces } from "../../../iso-game/3d/placeable.ts";

Deno.test("sheets keep the game's cells and cut nothing", () => {
  for (const [id, width] of [["pierre_plate", 192], ["grenier", 384]] as const) {
    const { w, h } = footprintSize(id);
    const { image, config } = singleSheet(id, placeableFaces(id, { x: 0, y: 0, r: 0, seed: 1 }), w, h);
    assert(config.imgWidth >= width && config.imgWidth % 192 === 0, `${id}: ${config.imgWidth}`);
    assertEquals([image.width, image.height], [config.imgWidth * 4, config.imgHeight]);
    for (let col = 0; col < 4; col++) {
      let drawn = 0, edge = 0;
      for (let y = 0; y < image.height; y++) {
        for (let x = 0; x < config.imgWidth; x++) {
          if (!image.data[(y * image.width + col * config.imgWidth + x) * 4 + 3]) continue;
          drawn++;
          if (!x || !y || x === config.imgWidth - 1 || y === image.height - 1) edge++;
        }
      }
      assert(drawn > 100 && !edge, `${id} column ${col}: ${drawn} drawn, ${edge} on the edge`);
    }
  }
});
