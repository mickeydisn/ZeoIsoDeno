import { assert, assertEquals } from "jsr:@std/assert@1";
import { carPlace } from "../trainCurve.ts";

Deno.test("the cars of a train follow one another on a straight track", () => {
  const tiles = Array.from({ length: 12 }, (_, x) => `${x},0`);
  const loco = carPlace(tiles, 8, 0, 1.6), wagon = carPlace(tiles, 8, 2, 1.6);
  assert(Math.abs(loco.x - wagon.x - 3.2) < 1e-9);
  assertEquals([loco.z, wagon.z, loco.yaw], [0.5, 0.5, Math.PI / 2]);
});
