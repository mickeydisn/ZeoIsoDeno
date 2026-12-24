/** The fleet: every boat floats, keeps to its size, and stays light enough to be drawn many times. */
import { assert, assertEquals } from "@std/assert";
import { placeable } from "../placeable.ts";
import { LOOKS, modelOf, type MoverLook } from "../moverLooks.ts";
import { BOATS } from "@iso-engine/generator/voxelBuilding/placeable/placeables/boats.ts";
import { cargoGeometry, cargoOf, CARGO_SHAPES } from "../cargo.ts";

Deno.test("boats: each one keeps to its length and beam, on the water, under 6 000 triangles", () => {
  for (const { id } of BOATS) {
    const boat = LOOKS[id as MoverLook].boat!;
    const m = placeable(id, { x: 0, y: 0, r: 0, seed: 1 });
    let long = 0, wide = 0, low = 0;
    for (let i = 0; i < m.positions.length; i += 3) {
      long = Math.max(long, Math.abs(m.positions[i]));
      low = Math.min(low, m.positions[i + 1]);
      wide = Math.max(wide, Math.abs(m.positions[i + 2]));
    }
    assert(long <= boat.length / 2 + 0.3, `${id}: ${long} long`);
    assert(wide <= boat.beam / 2 + 0.25, `${id}: ${wide} wide`);
    assert(low > -0.2, `${id}: ${low} under the water`);
    assert(m.index.length / 3 <= 6000, `${id}: ${m.index.length / 3} triangles`);
  }
});

Deno.test("boats: sails, paddle wheels and the crane move; funnels smoke", () => {
  for (const [id, parts] of [["barque_peche", 1], ["voilier", 2], ["vapeur", 2], ["cargo", 1]] as const) assertEquals(modelOf(id).parts.length, parts, id);
  assertEquals(modelOf("vapeur").chimneys.length, 4);
  assertEquals(modelOf("cargo").chimneys.length, 4);
});

Deno.test("cargo: the item carried gives the shape of the load", () => {
  assertEquals([cargoOf("wood").shape, cargoOf("flour").shape, cargoOf("coal").shape, cargoOf("rope").shape], ["logs", "sacks", "lumps", "crates"]);
  for (const s of CARGO_SHAPES) assert(cargoGeometry(s).index!.count > 0, s);
});
