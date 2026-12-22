import { assert, assertEquals } from "@std/assert";
import { BoatLinks, boatOf, DWELL, sailing } from "../web/boatLinks.ts";

Deno.test("a boat waits at the quay, sails there, waits, comes back", () => {
  assertEquals(sailing(0, 10), { t: 0, back: false, still: true });
  assertEquals(sailing(DWELL + 5, 10), { t: 0.5, back: false, still: false });
  assertEquals(sailing(DWELL + 10 + 1, 10), { t: 1, back: true, still: true });
  assertEquals(sailing(2 * DWELL + 15, 10).t, 0.5);
});

Deno.test("the boat fits the age and the load", () => {
  assertEquals([boatOf(4, "flour"), boatOf(6, "flour"), boatOf(5, "coal"), boatOf(9, "coal")], ["voilier", "vapeur", "peniche", "cargo"]);
});

Deno.test("the boats of a link follow the water and carry each way's item", () => {
  const boats = new BoatLinks((tiles) => tiles.filter((t) => t.y >= 0 && t.y <= 4));
  const way = boats.way({ x: 0, y: 0 }, { x: 30, y: 0 }, new Set())!;
  const movers = boats.movers({ id: 1, a: 0, b: 1, kind: "boat", item: "flour", acc: 0 }, way, 2, 4, 0, (x, z) => ({ x, z, y: 0 }));
  assertEquals(movers.length, 2);
  for (const m of movers) assert(m.points.every((p) => p.z >= 0 && p.z <= 4));
  assert(movers.some((m) => m.load !== null) && movers.some((m) => m.load === null), "one goes loaded, one comes back empty");
});
