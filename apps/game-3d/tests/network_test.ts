import { assertEquals } from "@std/assert";
import { looksOf, shuttle } from "../web/network.ts";

Deno.test("network: each kind of link has its vehicles, going there and back", () => {
  assertEquals(looksOf("etrain"), ["locomotive", "wagon"]);
  assertEquals(looksOf("boat"), ["peniche"]);
  assertEquals(looksOf("porters"), ["charrette"]);
  assertEquals([shuttle(0, 10), shuttle(5, 10), shuttle(15, 10), shuttle(20, 10)], [0, 0.5, 0.5, 0]);
});
