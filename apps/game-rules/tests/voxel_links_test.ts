/** The addresses game-rules reads: the short one Voxel Building writes, the full one of the Tech tree graph. */
import { assertEquals } from "jsr:@std/assert";
import { ruleAddress } from "../web/ui/voxelLinks.ts";

Deno.test("a rule's address", () => {
  assertEquals(ruleAddress("#age1_prehistoire/hut"), { file: "age1_prehistoire", section: "builds", id: "hut" });
  assertEquals(ruleAddress("#age2_hameau/recipes/plank"), { file: "age2_hameau", section: "recipes", id: "plank" });
  assertEquals(ruleAddress("#age1_prehistoire/harvest/VoxRock%2Fvox_stone_small*"), { file: "age1_prehistoire", section: "harvest", id: "VoxRock/vox_stone_small*" });
  assertEquals(ruleAddress("#"), null);
});
