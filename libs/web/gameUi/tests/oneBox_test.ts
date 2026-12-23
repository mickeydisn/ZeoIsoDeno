import { assertEquals } from "jsr:@std/assert@1";
import { type Box, pickBox } from "../oneBox.ts";

const has = (...list: Box[]) => (b: Box) => list.includes(b);

Deno.test("one box: the most important one speaks, the others wait", () => {
  assertEquals(pickBox(has("help", "alerts", "outing")), "outing");
  assertEquals(pickBox(has("help", "alerts", "order")), "alerts");
  assertEquals(pickBox(has("help", "rank", "outing")), "rank");
  assertEquals(pickBox(has()), null);
});

Deno.test("one box: nothing calls for the player during the first steps", () => {
  assertEquals(pickBox(has("outing", "alerts", "help"), true), null);
  assertEquals(pickBox(has("rank", "alerts"), true), "rank");
});
