import { assertEquals } from "jsr:@std/assert@1";
import { type Box, pickBox } from "../messages/oneBox.ts";

const has = (...list: Box[]) => (b: Box) => list.includes(b);

Deno.test("one box: the most important one speaks, the others wait", () => {
  assertEquals(pickBox(has("order", "rank")), "rank");
  assertEquals(pickBox(has("order")), "order");
  assertEquals(pickBox(has("order", "rank")), "rank");
  assertEquals(pickBox(has()), null);
});

Deno.test("one box: nothing calls for the player during the first steps", () => {
  assertEquals(pickBox(has("order"), true), null);
  assertEquals(pickBox(has("rank", "order"), true), "rank");
});
