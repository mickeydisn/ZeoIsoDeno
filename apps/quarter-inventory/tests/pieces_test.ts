/** Every piece of the exchange buildings holds faces on its tiles, whole and cut tile by tile. */
import { assert } from "@std/assert";
import { OUTPOSTS, type OutpostPeople } from "@iso-engine/generator/building/grow/families/outpostKinds.ts";
import { outpostPieces, outpostSoil } from "@iso-engine/generator/voxelBuilding/outpostCatalogue.ts";
import { splitTiles } from "@iso-engine/generator/voxelBuilding/outpostScene.ts";
import { framedPicture } from "@iso-engine/generator/voxelBuilding/pieceFrame.ts";

Deno.test("exchange pieces: each one of each people is drawn", () => {
  for (const people of Object.keys(OUTPOSTS) as OutpostPeople[]) {
    const pieces = outpostPieces(people);
    for (const p of pieces) assert(splitTiles(p.faces(3)).length > 0, `${people}:${p.id}`);
    const house = pieces[1], pic = framedPicture(house.faces(3), house.tiles, outpostSoil(people), 120, 120, 1);
    assert(pic.width > 0 && pic.width <= 132);
  }
});
