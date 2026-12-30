import { assert, assertEquals } from "jsr:@std/assert@1";
import { startSpot } from "../land/startSpot.ts";
import type { Point } from "../types.ts";

/** A world with a river at x >= 30 and trees everywhere. */
const view = {
  water: (tiles: Point[]) => tiles.filter((t) => t.x >= 30),
  near: () => Array.from({ length: 6 }, () => ({ x: 0, y: 0, sheet: "", label: "" })),
};

Deno.test("a new game starts on dry land with the river in sight", () => {
  const at = startSpot({ x: 0, y: 0 }, view);
  assert(at.x < 28 && at.x + 9 >= 30, JSON.stringify(at));
});

Deno.test("without water or plants to ask about, the asked spot is kept", () => {
  assertEquals(startSpot({ x: 3, y: 4 }, {}), { x: 3, y: 4 });
});

Deno.test("a new game does not start on the snow when the page says where it lies", () => {
  const view = { water: () => [], near: () => [] };
  assertEquals(startSpot({ x: 0.5, y: 0.5 }, view), { x: 0.5, y: 0.5 });
  const spot = startSpot({ x: 0.5, y: 0.5 }, { ...view, cold: (p) => p.x < 10 });
  assertEquals(spot.x >= 10, true);
});
