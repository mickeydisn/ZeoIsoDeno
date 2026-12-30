import { assertEquals } from "@std/assert";
import { cutUnder, hiddenTiles } from "../roads/tunnels.ts";

const line = (n: number) => Array.from({ length: n }, (_, x) => ({ x, y: 0 }));
const under = (taken: number[], n = 8, max = 4) => {
  const no = new Set(taken.map((x) => `${x},0`));
  return [...hiddenTiles(line(n), (k) => !no.has(k), (k) => no.has(k), max)];
};

Deno.test("tunnels: a straight run of 4 tiles at most goes under", () => {
  assertEquals(under([2]), ["2,0"]);
  assertEquals(under([2, 3, 4, 5]), ["2,0", "3,0", "4,0", "5,0"]);
  assertEquals(under([1, 2, 3, 4, 5]), []);
  assertEquals(under([0, 7]), [], "no mouth before the first tile or after the last");
});

Deno.test("tunnels: not round a corner", () => {
  const bent = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }];
  assertEquals([...hiddenTiles(bent, (k) => k !== "1,0", (k) => k === "1,0", 4)], []);
});

Deno.test("tunnels: the hidden tiles go with a mouth", () => {
  const belt = { tiles: ["0,0", "1,0", "2,0"], under: ["1,0"], acc: 0 };
  assertEquals([...cutUnder(belt, () => true)], ["1,0"]);
  assertEquals([...cutUnder(belt, (k) => k !== "2,0")], []);
});
