import { assertEquals } from "@std/assert";
import { clip, streetTiles } from "../web/streetSheet.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { frontOf } from "../web/shopFronts.ts";
import { boulevards } from "../web/traffic.ts";

const stone = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, "stone" as const]));

Deno.test("streets: stone paths two tiles wide become a street from age 6, a single line stays a path", () => {
  const paths = stone(["0,0", "1,0", "0,1", "1,1", "5,5", "6,5", "7,5"]);
  assertEquals([...streetTiles({ paths, age: 6, bridges: {}, placed: [] })].sort(), ["0,0", "0,1", "1,0", "1,1"]);
  assertEquals(streetTiles({ paths, age: 5, bridges: {}, placed: [] }).size, 0);
});

Deno.test("streets: a tile squeezed between two things of the pavement stays paved", () => {
  const paths = stone(["0,1", "1,1"]);
  const thing = (build: string, x: number, y: number) => ({ build, cells: [{ x, y }] });
  const placed = [thing("cafetables", 0, 0), thing("cafetables", 1, 0), thing("carriage", 0, 2), thing("carriage", 1, 2)] as unknown as GameState["placed"];
  assertEquals([...streetTiles({ paths, age: 6, bridges: {}, placed })].sort(), ["0,0", "0,1", "0,2", "1,0", "1,1", "1,2"]);
});

Deno.test("streets: a long straight boulevard is found once, a narrow street has none", () => {
  const street = new Set<string>(), wide = new Set<string>();
  for (let x = 0; x < 20; x++) for (let y = 0; y < 6; y++) wide.add(`${x},${y}`), y < 2 && street.add(`${x},${y}`);
  const block = { x: 0, y: 0, size: 16 };
  assertEquals(boulevards(wide, block), [{ turn: false, from: 0, to: 20, middle: 3 }]);
  assertEquals(boulevards(wide, { x: 16, y: 0, size: 16 }), []);
  assertEquals(boulevards(street, block), []);
});

Deno.test("streets: a square of the surface is cut on the true line of the kerb", () => {
  const square: [number, number, number][] = [[0, 0, 0], [1, 0, 1], [1, 1, 1], [0, 1, 0]];
  assertEquals(clip(square, 0.5, 1), [[0.5, 0, 0.5], [1, 0, 1], [1, 1, 1], [0.5, 1, 0.5]]);
});

Deno.test("shop fronts: only a side with pavement all along it", () => {
  const cells = [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => ({ x, y })));
  const block = { id: 1, cells } as unknown as GameState["placed"][number];
  assertEquals(frontOf(block, new Set(["0,3"])), null);
  assertEquals(frontOf(block, new Set(["0,3", "1,3", "2,3"]))?.out, [0, 1]);
});
