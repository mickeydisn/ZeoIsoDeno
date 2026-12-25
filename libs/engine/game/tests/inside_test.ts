import { assertEquals } from "@std/assert";
import { freeSpot, wayOut } from "../inside.ts";

// a building 3 x 3 whose middle column is a path open to the south; the rest is walls
const own = new Set([0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => `${x},${y}`)));
const path = new Set(["1,0", "1,1", "1,2"]);
const walls = new Set([...own].filter((k) => !path.has(k)));

Deno.test("inside a growing building people go by the free cells to the door", () => {
  assertEquals(wayOut(path, own, { x: 1, y: 0 }, { x: 1, y: 3 }, true), [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 2 }]);
});

Deno.test("a wall is not walked: no way from it", () => assertEquals(wayOut(path, own, { x: 0, y: 0 }, { x: 0, y: 3 }), null));

Deno.test("someone built over is moved to the nearest free cell; someone on a path stays", () => {
  assertEquals(freeSpot({ x: 0, y: 1 }, walls, own), { x: -1, y: 1 });
  assertEquals(freeSpot({ x: 1, y: 1 }, walls, own), null);
});

Deno.test("no route: none is given, and a closed court lets its person out", () => {
  const court = new Set([...own].filter((k) => k !== "1,1"));
  assertEquals(wayOut(new Set(["1,1"]), own, { x: 1, y: 1 }, { x: 1, y: 3 }, true), null);
  assertEquals(freeSpot({ x: 1, y: 1 }, court, own) !== null, true);
});

Deno.test("out to a plant: by the edge cell nearest to it, however long the way round", () => {
  // a path all round a building of one wall in the middle: the plant is behind the wall
  const round = new Set([...own].filter((k) => k !== "1,1"));
  assertEquals(wayOut(round, own, { x: 1, y: 0 }, { x: 1, y: 9 })?.at(-1), { x: 1, y: 2 });
});
