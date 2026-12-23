import { assertEquals } from "@std/assert";
import { facing, rowPlaces } from "../web/townLaying.ts";

const block = [0, 1, 2].flatMap((x) => [0, 1, 2].map((y) => ({ x, y })));

Deno.test("town: the front of a block turns to the street, the corner block to both its streets", () => {
  assertEquals(facing(block, (_, y) => y === 3), 0);
  assertEquals(facing(block, (_, y) => y === -1), 2);
  assertEquals(facing(block, (x) => x === -1), 1);
  assertEquals(facing(block, (x) => x === 3), 3);
  assertEquals(facing(block, () => false), null);
  assertEquals(facing(block, (x, y) => y === 3 || x === -1, true), 1);
});

Deno.test("town: a drag sets the next buildings side by side, none before a full width", () => {
  assertEquals(rowPlaces({ x: 0, y: 0 }, { x: 2, y: 1 }, 3, 3), []);
  assertEquals(rowPlaces({ x: 0, y: 0 }, { x: 7, y: 1 }, 3, 3), [{ x: 3, y: 0 }, { x: 6, y: 0 }]);
  assertEquals(rowPlaces({ x: 0, y: 0 }, { x: 0, y: -4 }, 3, 3), [{ x: 0, y: -3 }]);
});
