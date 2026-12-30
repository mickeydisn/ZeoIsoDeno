import { assertEquals } from "@std/assert";
import { facing, rowPlaces , snap } from "../towns/townLaying.ts";
import { widen } from "../roads/streetWidth.ts";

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

Deno.test("a block slides against the street beside it", () => {
  const isPath = (_x: number, y: number) => y >= 5 && y <= 6;
  const block = (y: number) => [0, 1, 2].flatMap((j) => [0, 1, 2].map((i) => ({ x: i, y: y + j })));
  assertEquals(snap(block(2), isPath), [0, 0]); // touching already
  assertEquals(snap(block(0), isPath), [0, 2]); // two tiles short
  assertEquals(snap(block(3), isPath), [0, -1]); // one tile on the street
  assertEquals(snap(block(-9), isPath), [0, 0]); // nothing near
});

Deno.test("a drawn line is widened into a street", () => {
  const line = [0, 1, 2, 3].map((x) => ({ x, y: 0 }));
  assertEquals(widen(line, 1).length, 4);
  assertEquals(widen(line, 2).length, 10); // 5 long (the end square), 2 wide
});
