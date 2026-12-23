/** The first morning has no snow left, and the fire's disc of light follows the ground. */
import { assert, assertEquals } from "@std/assert";
import { SEASON, seasonLook } from "../../../libs/3d/look/season.ts";
import { draped } from "../../../iso-game/3d/lights.ts";

Deno.test("first morning: no snow on the 1st of March, snow in the middle of winter", () => {
  seasonLook(0, 0);
  assertEquals(SEASON.snow.value, 0);
  seasonLook(3, 0.5);
  assert(SEASON.snow.value > 0.7);
});

Deno.test("fire light: every vertex of its disc is just over the ground", () => {
  const ground = (x: number, z: number) => Math.sin(x / 5) * 3 + z * 0.1;
  const at = draped([{ x: 3, y: 0, z: 4, radius: 24 }], ground).getAttribute("position");
  for (let i = 0; i < at.count; i++) assert(Math.abs(at.getY(i) - ground(at.getX(i), at.getZ(i)) - 0.06) < 1e-4);
});
