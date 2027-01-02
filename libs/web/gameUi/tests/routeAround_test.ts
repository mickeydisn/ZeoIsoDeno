import { assert, assertEquals } from "jsr:@std/assert@1";
import { findAround } from "../paths/routeAround.ts";

const wall = (t: { x: number; y: number }) => t.x === 3 && t.y > -4 && t.y < 4 ? null : 1;

Deno.test("trail: goes round a wall, tile by tile", () => {
  const way = findAround({ x: 0, y: 0 }, { x: 6, y: 0 }, wall)!;
  assertEquals([way[0], way.at(-1)], [{ x: 0, y: 0 }, { x: 6, y: 0 }]);
  assert(way.every((t) => wall(t) !== null));
  assert(way.every((t, i) => !i || Math.abs(t.x - way[i - 1].x) + Math.abs(t.y - way[i - 1].y) === 1));
});

Deno.test("trail: straight pieces preferred, and no way is told", () => {
  const way = findAround({ x: 0, y: 0 }, { x: 4, y: 4 }, () => 1)!;
  const turns = way.filter((t, i) => i && i < way.length - 1 && (way[i + 1].x - t.x !== t.x - way[i - 1].x)).length;
  assertEquals([way.length, turns], [9, 1]);
  assertEquals(findAround({ x: 0, y: 0 }, { x: 6, y: 0 }, (t) => t.x === 3 ? null : 1), null);
});
