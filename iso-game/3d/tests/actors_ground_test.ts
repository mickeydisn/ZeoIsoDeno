/** Characters on the ground of the 3D world: feet on the drawn slope, never put on water. */
import { assert, assertEquals } from "@std/assert";
import { Actors, type Ground } from "../actors.ts";

const size = 8, n = size * size;
/** The east half is dry and slopes up eastwards; the west half is water. */
const dry = Array.from({ length: n }, (_, i) => (i % size >= 4 ? 1 : 0));
const ground: Ground = {
  size,
  top: new Array(n).fill(1),
  lvl: new Array(n).fill(1),
  dry,
  spawn: dry.flatMap((d, i) => (d ? [i] : [])),
  at: (x) => 1 + 0.1 * x,
};

Deno.test("characters stand on dry tiles and follow the slope as drawn", () => {
  const actors = new Actors();
  actors.place(ground);
  actors.count = 3;
  for (let t = 0; t < 30; t++) actors.update(t / 30);
  // the same height above the drawn slope for all (their feet), whatever the flat column says
  const above = actors.group.children.map((r) => r.position.y - ground.at!(r.position.x, r.position.z)!);
  for (const root of actors.group.children) assert(root.position.x > -1, `on the dry half, got x = ${root.position.x}`);
  assertEquals(actors.group.children.length, 3);
  assert(Math.max(...above) - Math.min(...above) < 0.02, `feet on the slope: ${above}`);
  actors.count = 0;
});
