/** Every model a game of the real rules can show has its iso sheet (apps/asset-voxel-building/tools/bakeSheets.ts). */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { SPECIALITY } from "../../../libs/engine/game/townLife.ts";
import { townPlan } from "../../../libs/engine/game/townPlan.ts";
import { modelOf } from "../../../libs/engine/generator/voxelBuilding/placeable/buildingModel.ts";
import { PLACEABLES } from "../../../libs/engine/generator/voxelBuilding/placeable/placeableData.ts";
import { ruleModels, TOWN_KIT } from "../../../libs/engine/generator/voxelBuilding/placeable/ruleModels.ts";
import { STAGED_MODELS } from "../../../libs/engine/generator/voxelBuilding/placeable/isoViaduct.ts";
import { drawnFaces, isoFaces } from "../../../libs/engine/generator/voxelBuilding/placeable/isoSheet.ts";
import { RISE, RISING } from "../../../libs/engine/generator/voxelBuilding/placeable/isoHeights.ts";
import { COTTAGES, DOORS, LODGES } from "../../../libs/engine/generator/voxelBuilding/placeable/isoHomes.ts";
import { PLAIN, shedDress } from "../../../libs/engine/generator/voxelBuilding/placeable/isoSheds.ts";
import { TALL_DOOR } from "../../../libs/engine/generator/voxelBuilding/placeable/isoShapes.ts";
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

// The rule changed on 23/12: a person of 0.8 tile already mends half of the fault, so only what one enters or
// climbs rises, by 1.35 at most, and nothing with a wheel or a known shape is stretched (it was: a least height
// for every building of 2 x 2 and more).
Deno.test("beside a person of 0.8 tile: what one enters rises by 1.35 at most, the rest keeps its shape", () => {
  const span = (faces: { pts: number[][]; part?: number }[]) => {
    const z = faces.flatMap((f) => f.pts.map((p) => p[2]));
    return Math.max(...z) - Math.min(...z);
  };
  const wrong: string[] = [];
  for (const { model } of ruleModels(rules!.builds)) {
    // these are drawn anew, not stretched: the viaduct, the offices turned into houses, what was too small
    if (model === "viaduc" || COTTAGES[model] || LODGES[model] || ["caleche", "fabrique_encre"].includes(model)) continue;
    const drawn = drawnFaces(model), risen = isoFaces(model);
    if (!RISING.includes(model)) {
      if (JSON.stringify(drawn) !== JSON.stringify(risen)) wrong.push(`${model} changed`);
      continue;
    }
    const k = span(risen) / span(drawn);
    if (!(k > 1.05 && k < RISE + 0.01)) wrong.push(`${model} rises ${k.toFixed(2)}`);
    // a moving part is carried up whole
    for (const part of new Set(drawn.map((f) => f.part ?? 0))) {
      if (!part) continue;
      const own = (faces: typeof drawn) => span(faces.filter((f) => f.part === part));
      if (Math.abs(own(risen) - own(drawn)) > 0.01) wrong.push(`${model} part ${part} stretched`);
    }
  }
  assertEquals(wrong, []);
});

Deno.test("every plain box has a door a person of 0.8 tile walks through", () => {
  for (const model of PLAIN) assert(shedDress(model, isoFaces(model)).length > 0 || shedDress(model, drawnFaces(model)).length > 0, model);
});

Deno.test("the offices, the lodges and the blank walls have a door a person walks through", () => {
  // the door colour of the iso dressing (isoShapes.ts), and how high it stands
  const door = (model: string) => {
    const z = isoFaces(model).filter((f) => Math.round(f.color[0] * 255) === 0x6b && Math.round(f.color[1] * 255) === 0x40).flatMap((f) => f.pts.map((p) => p[2]));
    return z.length ? Math.max(...z) - Math.min(...z) : 0;
  };
  for (const model of [...Object.keys(COTTAGES), ...Object.keys(LODGES), "immeuble", "immeuble_a", "gare", "atelier_locomotives", "aeroport", "pas_de_tir"]) {
    assert(Math.abs(door(model) - TALL_DOOR) < 0.02, `${model} ${door(model)}`);
  }
  for (const [model, [, , , high]] of Object.entries(DOORS)) assert(Math.abs(door(model) - high) < 0.02, `${model} ${door(model)}`);
});
