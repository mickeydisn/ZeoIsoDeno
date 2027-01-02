import { assertEquals } from "jsr:@std/assert";
import { Heap } from "../core/heap.ts";

Deno.test("heap: the least comes first", () => {
  const heap = new Heap<number>((a, b) => a < b);
  for (const v of [5, 3, 8, 3, 1, 9]) heap.push(v);
  assertEquals([heap.peek(), heap.size], [1, 6]);
  assertEquals(Array.from({ length: 7 }, () => heap.pop()), [1, 3, 3, 5, 8, 9, undefined]);
});
