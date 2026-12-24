import { assertEquals } from "jsr:@std/assert@1";
import { pickBlock } from "../aim.ts";
import { planRoute } from "../routing.ts";

const hut = { id: 1, cells: [{ x: 4, y: 4 }, { x: 5, y: 4 }, { x: 4, y: 5 }, { x: 5, y: 5 }], floor: 0, top: 2 };
/** A camera south of the hut looking north and down at 45 degrees, aimed at the ground point (x, z). */
const ray = (x: number, z: number) => [{ x, y: 20, z: z + 20 }, { x: 0, y: -1, z: -1 }] as const;

Deno.test("aim: the mouse on the roof takes the building, not the ground behind it", () => {
  // the ground point is 1 tile north of the hut, the ray goes through its roof
  assertEquals(pickBlock(...ray(4.5, 3), [hut]), { x: 4, y: 4 });
  // far north, or beside it: the ground
  assertEquals(pickBlock(...ray(4.5, 0.5), [hut]), null);
  assertEquals(pickBlock(...ray(8, 5), [hut]), null);
});

Deno.test("trail: released on a building, from any side, it joins it", () => {
  const post = { id: 2, cells: [{ x: 12, y: 4 }] };
  const world = { buildings: [hut, post], hasPath: () => false, reasonOf: () => null, isWater: () => false, bridge: { cost: undefined, max: 0, wood: 0 } };
  for (const start of [{ x: 4, y: 0 }, { x: 0, y: 4 }, { x: 4, y: 9 }, { x: 9, y: 5 }]) {
    for (const end of hut.cells) {
      const r = planRoute({ start, end, ...world });
      assertEquals([r.bad.length, r.linked.includes(1)], [0, true], JSON.stringify([start, end, r.all]));
    }
  }
});
