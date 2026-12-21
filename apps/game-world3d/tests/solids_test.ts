/** Nobody walks through trees, buildings or people. */
import { assert, assertAlmostEquals } from "@std/assert";
import { depthIn, pushOut, type Solids } from "../web/game/solids.ts";

const world: Solids = { discs: [{ x: 5, z: 0, r: 0.35 }], boxes: [{ x0: 10, z0: -1, x1: 12, z1: 1 }] };

Deno.test("solids: a walker goes round a trunk and stops at a wall", () => {
  let x = 0, z = 0.05;
  for (let i = 0; i < 400; i++) {
    ({ x, z } = pushOut(world, x + 0.05, z, 0.2));
    assert(depthIn(world, x, z, 0.2) < 1e-3, `in something at ${x.toFixed(2)}, ${z.toFixed(2)}`);
  }
  assert(x > 5.6, "round the trunk");
  assert(x < 9.81, "stopped by the wall");
});

Deno.test("solids: started inside a building, it comes out by the nearest side", () => {
  const p = pushOut(world, 10.2, 0, 0.2);
  assertAlmostEquals(p.x, 9.8, 1e-6);
});
