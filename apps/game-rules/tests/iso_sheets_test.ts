/** Every model a game of the real rules can show has its iso sheet (apps/asset-voxel-building/tools/bakeSheets.ts). */
import { assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { SPECIALITY } from "../../../libs/engine/game/townLife.ts";
import { townPlan } from "../../../libs/engine/game/townPlan.ts";
import { modelOf } from "../../../libs/engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { PLACEABLES } from "../../../libs/engine/generator/voxelBuilding/placeable/placeableData.ts";
import { ruleModels, TOWN_KIT } from "../../../libs/engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { STAGED_MODELS } from "../../../libs/engine/generator/voxelBuilding/placeable/isoViaduct.ts";
import { isoFaces } from "../../../libs/engine/generator/voxelBuilding/placeable/isoSheet.ts";
import { LEAST, leastHeight, mainHeight } from "../../../libs/engine/generator/voxelBuilding/placeable/isoHeights.ts";
import { SINGLE_GEN_DIR, singleGroup } from "../../../libs/engine/generator/voxelBuilding/singleSheet.ts";
import { ASSET_IMG_ABS, assetConfPath } from "../../../libs/server/asset/assetConfigFiles.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const AGES = Array.from({ length: 15 }, (_, i) => i + 1), LOOKS = Array.from({ length: 16 }, (_, i) => i);

/** The models a building of the rules can take, over all ages and variants, and as a wreck. */
const modelsOf = (def: (typeof rules & object)["builds"][number]): string[] => [
  ...AGES.flatMap((age) => LOOKS.map((n) => modelOf(def, n, Math.max(age, def.age)))).filter((m) => m !== null),
  ...(def.salvage && PLACEABLES.some((p) => p.id === def.id) ? [def.id] : []),
];

/** Everything the towns put down, at every size, speciality and choice (libs/engine/game/townPlan.ts). */
function townBuilds(): Set<string> {
  const out = new Set<string>();
  for (const biome of Object.keys(SPECIALITY)) {
    for (let level = 1; level <= 8; level++) {
      for (const homes of [1, 4, 12, 40]) {
        for (const choice of [undefined, "trade", "craft"] as const) {
          const town = { id: 1, name: "town", biome, x: 0, y: 0, level, homes, people: homes * 2, stock: [], grows: [], acc: 0, choice };
          townPlan(town as Parameters<typeof townPlan>[0], () => ({ w: 2, h: 2 })).things.forEach((t) => out.add(t.build));
        }
      }
    }
  }
  return out;
}

/** The labels of the sheet of `model`, or none when its config or its picture is missing. */
async function labels(model: string): Promise<string[]> {
  try {
    const config = JSON.parse(await Deno.readTextFile(assetConfPath(singleGroup(model))!));
    await Deno.stat(`${ASSET_IMG_ABS}/${SINGLE_GEN_DIR}/${singleGroup(model)}.png`);
    return config.lazy && config.images[0].anchor ? config.images.map((i: { label: string }) => i.label) : [];
  } catch {
    return [];
  }
}

Deno.test("no model the game can ask for without its iso sheet", async () => {
  const town = townBuilds();
  const asked = new Set([
    ...ruleModels(rules!.builds).map((w) => w.model),
    ...rules!.builds.flatMap(modelsOf),
    ...TOWN_KIT,
    ...rules!.builds.filter((b) => town.has(b.id)).flatMap(modelsOf),
  ]);
  const missing: string[] = [];
  for (const model of asked) if (!(await labels(model)).includes(`bld_${model}`)) missing.push(model);
  assertEquals(missing, []);
});

Deno.test("every home has its lights of the night", async () => {
  const homes = new Set(rules!.builds.filter((b) => b.houses).flatMap(modelsOf)), dark: string[] = [];
  for (const model of homes) if (!(await labels(model)).includes(`lit_${model}`)) dark.push(model);
  assertEquals(dark, []);
});

Deno.test("every building of the towns is one of the rules", () => {
  assertEquals([...townBuilds()].filter((id) => !rules!.builds.some((b) => b.id === id)), []);
});

Deno.test("every building of the rules shows a model", () => {
  assertEquals(rules!.builds.filter((b) => !modelOf(b, 0, b.age)).map((b) => b.id), []);
});

Deno.test("a staged monument has a picture for each stage being built", async () => {
  for (const model of STAGED_MODELS) {
    const def = rules!.builds.find((b) => modelOf(b, 0, b.age) === model)!, known = await labels(model);
    assertEquals(def.stages!.map((_, i) => `stage_${model}_${i + 1}`).filter((l) => !known.includes(l)), []);
  }
});

Deno.test("beside a person of 0.8 tile: a hut over 1.5 tile, a building one walks into over 1.75", () => {
  const low: string[] = [];
  for (const { model } of ruleModels(rules!.builds)) {
    const least = leastHeight(model), main = least && mainHeight(isoFaces(model));
    // a yard of posts and frames may stop short: never under the hut's height
    if (least && main < Math.min(least, LEAST.hut) - 0.02) low.push(`${model} ${main.toFixed(2)} < ${least.toFixed(2)}`);
  }
  assertEquals(low, []);
});
