/** Every model a game of the real rules can show has its iso sheet (apps/asset-voxel-building/tools/bakeSheets.ts). */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { ruleModels } from "../../../libs/engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { modelOf } from "../../../libs/engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { SINGLE_GEN_DIR, singleGroup } from "../../../libs/engine/generator/voxelBuilding/singleSheet.ts";
import { ASSET_IMG_ABS, assetConfPath } from "../../../libs/server/asset/assetConfigFiles.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

Deno.test("no building of the rules without its iso sheet", async () => {
  const missing: string[] = [];
  for (const { model } of ruleModels(rules!.builds)) {
    try {
      const config = JSON.parse(await Deno.readTextFile(assetConfPath(singleGroup(model))!));
      assert(config.lazy && config.images[0].label === `bld_${model}` && config.images[0].anchor);
      await Deno.stat(`${ASSET_IMG_ABS}/${SINGLE_GEN_DIR}/${singleGroup(model)}.png`);
    } catch {
      missing.push(model);
    }
  }
  assertEquals(missing, []);
});

Deno.test("every building of the rules shows a model", () => {
  assertEquals(rules!.builds.filter((b) => !modelOf(b, 0, b.age)).map((b) => b.id), []);
});
