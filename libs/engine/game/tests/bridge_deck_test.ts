/** A low bridge is one flat deck, over the water and level with its banks; a line that joins it digs nothing down to the river bed. */
import { assertEquals } from "@std/assert";
import { lowDeck } from "../water/deck.ts";
import { gradeLandOf, gradeLine } from "../land/grade.ts";
import type { GameState, Point } from "../types.ts";

const line = (x0: number, x1: number, y = 0): Point[] => Array.from({ length: x1 - x0 + 1 }, (_, i) => ({ x: x0 + i, y }));
/** A river from x = 0 to 3, its bed uneven. */
const wet = (x: number) => x >= 0 && x <= 3;
const ground = (left: number, right: number, bed = [2, 3, 1, 0]) => ({ level: (x: number) => wet(x) ? bed[x] : x < 0 ? left : right, water: wet });
const laid = (tiles: Point[]) => ({ paths: Object.fromEntries(tiles.map((t) => [`${t.x},${t.y}`, "earth"])), bridges: Object.fromEntries(tiles.filter((t) => wet(t.x)).map((t) => [`${t.x},${t.y}`, true])), placed: [] }) as unknown as GameState;
const heights = (s: GameState, g: { level(x: number, y: number): number }, y = 0) => [0, 1, 2, 3].map((x) => lowDeck(s, g.level, x, y).level);

Deno.test("one height for a whole bridge, a wide one too, whatever the banks and the water under it", () => {
  const g = { level: (x: number, y: number) => wet(x) ? [2, 3, 1, 0][x] : y ? 4 : 2 };
  const s = laid([...line(-1, 4), ...line(-1, 4, 1)]);
  assertEquals([heights(s, g), heights(s, g, 1)], [[4, 4, 4, 4], [4, 4, 4, 4]]);
  // banks under the water: the deck stays over the highest of it
  assertEquals(heights(laid(line(-1, 4)), ground(1, 1)), [3, 3, 3, 3]);
  // no way comes to it yet
  assertEquals(lowDeck(laid(line(0, 3)), ground(5, 5).level, 1, 0), { level: 3, banked: false });
});

Deno.test("a new bridge: the water and the two ends of the banks at one level, over the water", () => {
  for (const [a, b] of [[1, 1], [0, 3], [1, 4], [5, 5]]) {
    const g = gradeLine("earth", line(-5, 8), gradeLandOf(laid([]), ground(a, b)));
    const deck = g.levels.slice(4, 10); // x = -1 to 4
    assertEquals(deck, Array(6).fill(deck[0]), `banks ${a} ${b}`);
    assertEquals(deck[0] >= 3, true);
  }
});

Deno.test("a path that joins a bridge moves no ground when its bank is at the deck", () => {
  const g = ground(5, 5);
  // at the end of the deck, its bank not laid yet
  assertEquals(gradeLine("earth", line(4, 8), gradeLandOf(laid(line(-1, 3)), g)).change, []);
  // a bridge with no bank at all asks nothing of the line that comes to it
  assertEquals(gradeLine("earth", line(4, 8), gradeLandOf(laid(line(0, 3)), g)).change, []);
  // a bank two levels under the deck: it climbs to it one level a tile, nothing further moves
  const low = gradeLine("earth", line(4, 8), gradeLandOf(laid(line(-1, 3)), ground(5, 3)));
  assertEquals(low.levels, [5, 4, 3, 3, 3]);
  assertEquals(low.change.filter((c) => c.y === 0).map((c) => [c.x, c.to]), [[4, 5], [5, 4]]);
});

Deno.test("a path never dips just before a bridge", () => {
  // a hollow of one level between the path and the deck, on each side
  const dip = { level: (x: number) => wet(x) ? 3 : x === -2 || x === 5 ? 2 : 4, water: wet };
  const across = gradeLine("earth", line(-6, 9), gradeLandOf(laid([]), dip));
  const joined = gradeLine("earth", line(4, 9), gradeLandOf(laid(line(-1, 3)), dip));
  for (const levels of [across.levels, joined.levels]) assertEquals(levels.filter((v) => v < 3), []);
  const [left, right] = [across.levels.slice(0, 6), across.levels.slice(10)];
  assertEquals([left, right].map((side) => side.includes(2)), [false, false]);
});

for (const by of [1, 3, 5]) {
  Deno.test(`banks uneven by ${by}: both ends stand at the deck, ramps of one level a tile`, () => {
    const g = ground(10, 10 - by, [2, 2, 2, 2]), land = gradeLandOf(laid([]), g);
    // the stroke ends on the water: the far bank is raised all the same
    const made = gradeLine("earth", line(-4, 3), land);
    assertEquals(made.change.find((c) => c.x === 4 && c.y === 0)?.to, 10);
    // then down from it, one level a tile
    const s = laid(line(-4, 3));
    s.earth = Object.fromEntries(made.change.map((c) => [`${c.x},${c.y}`, c.to]));
    const joined = gradeLine("earth", line(4, 12), gradeLandOf(s, g));
    assertEquals(joined.levels, Array.from({ length: 9 }, (_, k) => Math.max(10 - k, 10 - by)));
  });
}

Deno.test("a two wide bridge: the four ends at the deck", () => {
  const g = { level: (x: number) => wet(x) ? 2 : x < 0 ? 8 : 5, water: wet };
  const made = gradeLine("stone", [...line(-3, 6), ...line(-3, 6, 1)], gradeLandOf(laid([]), g));
  const to = new Map(made.change.map((c) => [`${c.x},${c.y}`, c.to]));
  assertEquals([0, 1].map((y) => to.get(`4,${y}`)), [8, 8]);
  assertEquals(to.size, made.change.length);
});

Deno.test("a way already laid at a bank, turning, is regraded to follow", () => {
  const g = { level: (x: number) => wet(x) ? 2 : x < 0 ? 8 : 5, water: wet };
  const s = laid([{ x: 4, y: 0 }, { x: 4, y: 1 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }]);
  const made = gradeLine("earth", line(-3, 3), gradeLandOf(s, g));
  const to = new Map(made.change.map((c) => [`${c.x},${c.y}`, c.to]));
  assertEquals(["4,0", "4,1", "4,2", "5,2"].map((k) => to.get(k) ?? 5), [8, 7, 6, 5]);
});

Deno.test("a building at a bank: refused, and the banks of a bridge that stands do not move", () => {
  const g = { level: (x: number) => wet(x) ? 2 : x < 0 ? 8 : 5, water: wet };
  const s = { ...laid([]), placed: [{ cells: [{ x: 4, y: 0 }] }] } as GameState;
  assertEquals(gradeLine("earth", line(-3, 3), gradeLandOf(s, g)).refused, "bridge_bank");
  assertEquals(gradeLandOf(laid(line(-1, 4)), g).bank!(4, 0), true);
});
