import { assertEquals } from "@std/assert";
import type { Ctx } from "../ctx.ts";
import { freeSpot, wayOut } from "../people/inside.ts";
import { byCourts } from "../roads/walls.ts";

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

Deno.test("no leg goes through a wall: by the court to the middle, round the building to the other side", () => {
  // a building 3 x 3: walls, a court from the south to the middle
  const cells = [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => ({ x, y }))), names = ["Wall", "YardIn"];
  const grown = cells.map((c) => [c.x, c.y, c.x === 1 && c.y > 0 ? 1 : 0, 0]);
  const c = { s: { paths: {}, placed: [{ id: 1, build: "grow_home4", x: 0, y: 0, cells, grow: { names, grown, closed: [] } }] } } as unknown as Ctx;
  const solid = (p: { x: number; y: number }) => cells.some((q) => q.x === p.x && q.y === p.y) && !(p.x === 1 && p.y > 0);
  const into = byCourts(c, { x: -2, y: 1 }, [{ x: 1, y: 1 }]), round = byCourts(c, { x: -2, y: 0 }, [{ x: 5, y: 0 }]);
  assertEquals([into.at(-1), into.some(solid)], [{ x: 1, y: 1 }, false]);
  assertEquals([round.at(-1), round.some(solid)], [{ x: 5, y: 0 }, false]);
  // closed in by walls: the nearest free cell, and a way that meets none stays as it is
  assertEquals(solid(byCourts(c, { x: -2, y: 0 }, [{ x: 0, y: 0 }]).at(-1)!), false);
  assertEquals(byCourts(c, { x: -2, y: -2 }, [{ x: 5, y: -2 }]), [{ x: 5, y: -2 }]);
});
