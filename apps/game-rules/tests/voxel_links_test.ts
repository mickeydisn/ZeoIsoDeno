/** The address game-rules reads is the one Voxel Building writes. */
import { assertEquals } from "jsr:@std/assert";
import { ruleAddress } from "../web/ui/voxelLinks.ts";

Deno.test("a rule's address", () => {
  assertEquals(ruleAddress("#age1_prehistoire/hut"), { file: "age1_prehistoire", id: "hut" });
  assertEquals(ruleAddress("#"), null);
});
