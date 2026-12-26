import { assert, assertAlmostEquals } from "@std/assert";
import { distanceFor } from "../topview.ts";

Deno.test("top view: the distance gives the tiles seen in height (64 px a tile: 11 tiles at 720 p)", () => {
  const d = distanceFor(720 / 64);
  // the picture's height at the focus, along the ground, is 2 d tan(fov/2) / sin(pitch)
  const seen = (2 * d * Math.tan((25 / 2) * Math.PI / 180)) / Math.sin(60 * Math.PI / 180);
  assertAlmostEquals(seen, 11.25, 1e-6);
  assert(distanceFor(720 / 24) > 2 * distanceFor(720 / 64)); // zoomed out: much farther
});
