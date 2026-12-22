import { assertEquals } from "@std/assert";
import { FOOTPRINTS } from "@iso-engine/game/footprints.ts";
import { PLACEABLES } from "../placeableData.ts";

Deno.test("footprints: the sizes the engine knows are the ones of the 3D buildings", () => {
  assertEquals(Object.fromEntries(FOOTPRINTS), Object.fromEntries(PLACEABLES.map((p) => [p.id, { w: p.w, h: p.h }])));
});
