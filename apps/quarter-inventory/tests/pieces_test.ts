/** Every piece of the exchange buildings holds faces on its tiles, whole and cut tile by tile. */
import { assert } from "@std/assert";
import { VILLAGE_OUTPOSTS, type VillagePeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { outpostPieces, outpostSoil } from "@iso-engine/generator/voxelBuilding/places/outpostCatalogue.ts";
import { splitTiles } from "@iso-engine/generator/voxelBuilding/places/outpostScene.ts";
import { framedPicture } from "@iso-engine/generator/voxelBuilding/places/pieceFrame.ts";

Deno.test("exchange pieces: each one of each people is drawn", () => {
  for (const people of Object.keys(VILLAGE_OUTPOSTS) as VillagePeople[]) {
    const pieces = outpostPieces(people);
    for (const p of pieces) assert(splitTiles(p.faces(3)).length > 0, `${people}:${p.id}`);
    const one = pieces[1], pic = framedPicture(one.faces(3), one.tiles, outpostSoil(people), 120, 120, 1);
    assert(pic.width > 0 && pic.width <= 132);
  }
});
