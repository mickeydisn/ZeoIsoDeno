import { assert } from "@std/assert";
import { blockSignatures } from "../web/pathSheet.ts";
import { assertEquals } from "@std/assert";
import { looksOf, shuttle } from "../web/network.ts";

Deno.test("network: each kind of link has its vehicles, going there and back", () => {
  assertEquals(looksOf("etrain"), ["locomotive", "wagon"]);
  assertEquals(looksOf("boat"), []); // drawn on the water by boatLinks.ts
  assertEquals(looksOf("porters"), ["charrette"]);
  assertEquals([shuttle(0, 10), shuttle(5, 10), shuttle(15, 10), shuttle(20, 10)], [0, 0.5, 0.5, 0]);
});

Deno.test("path sheet: a new tile changes only the blocks near it", () => {
  const before = blockSignatures({ "5,5": "earth", "40,40": "earth" });
  const after = blockSignatures({ "5,5": "earth", "40,40": "earth", "6,5": "earth" });
  assertEquals(before.get("2,2"), after.get("2,2"));
  assert(before.get("0,0") !== after.get("0,0"));
  assertEquals(blockSignatures({ "16,3": "earth" }).has("0,0"), true);
});
