/** A low bridge is one flat deck, over the water and level with its banks; a line that joins it digs nothing down to the river bed. */
import { assertEquals } from "@std/assert";
import { lowDeck } from "../deck.ts";
import { gradeLandOf, gradeLine } from "../grade.ts";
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

Deno.test("a line up a steep bank starts at the deck: it never lifts the whole bridge", () => {
  const steep = { level: (x: number) => wet(x) ? 2 : x < 0 ? 3 : 4 + (x - 4) * 3, water: wet };
  const g = gradeLine("earth", line(4, 9), gradeLandOf(laid(line(-1, 3)), steep));
  assertEquals([g.refused, g.levels[0]], [undefined, 3]);
});
