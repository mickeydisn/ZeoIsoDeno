/**
 * Structure rules of the repo (.agent/cleaner/SKILL-clean-structure.md, section 3).
 *
 * Runs .agent/cleaner/check-deps.ts. Today's broken imports are listed in KNOWN.
 * The test fails on a NEW broken import, and on a fixed one still listed:
 * when a refactor step fixes a link, remove its line here (the list only shrinks).
 * Same pattern as iso-game/tests/layers_test.ts.
 */
import { assertEquals } from "jsr:@std/assert";
import { brokenImports } from "../../.agent/cleaner/check-deps.ts";

/** Broken imports still left (19/12/2026), `file  =>  target`. */
const KNOWN: string[] = [
  "apps/asset-voxel-env/tools/format.ts  =>  iso-config/asset-voxel-env",
  "apps/generator-map/web/ui/assetThumbs.ts  =>  iso-game/render/asset/assetUtils.ts",
  "libs/engine/asset/voxelBuilding/building.ts  =>  libs/engine/generator/building/generate/generator.ts",
  "libs/engine/asset/voxelBuilding/building.ts  =>  libs/engine/generator/building/place.ts",
  "libs/engine/asset/voxelBuilding/building.ts  =>  libs/engine/generator/building/types.ts",
  "libs/engine/asset/voxelBuilding/edges.ts  =>  libs/engine/generator/building/config/labels.ts",
  "libs/engine/asset/voxelBuilding/edges.ts  =>  libs/engine/generator/building/types.ts",
  "libs/engine/asset/voxelBuilding/exports.ts  =>  libs/engine/generator/building/types.ts",
  "libs/engine/asset/voxelBuilding/generate.ts  =>  libs/engine/generator/building/types.ts",
  "libs/engine/asset/voxelBuilding/sheet.ts  =>  libs/engine/generator/building/types.ts",
  "libs/engine/asset/voxelBuilding/storeys.ts  =>  libs/engine/generator/building/types.ts",
  "libs/engine/asset/voxelBuilding/suggest.ts  =>  libs/engine/generator/building/types.ts",
  "libs/engine/asset/voxelBuilding/tests/voxelBuilding_test.ts  =>  libs/engine/generator/building/types.ts",
  "libs/engine/generator/building/tests/assets_model_test.ts  =>  iso-config/generator-building",
  "libs/engine/generator/building/tests/recipe_compile_test.ts  =>  iso-config",
  "libs/engine/generator/building/tests/recipe_compile_test.ts  =>  iso-config/generator-building",
  "libs/engine/generator/building/tests/recipe_compile_test.ts  =>  iso-config/generator-building-recipe",
  "libs/engine/generator/building/tests/recipe_compile_test.ts  =>  iso-config/generator-building-recipe/catalogue.json",
  "libs/engine/generator/building/tests/usage_test.ts  =>  iso-config",
  "libs/engine/generator/building/tests/variants_test.ts  =>  iso-config/generator-building",
  "libs/engine/iso/tileOutline.ts  =>  libs/engine/asset/tileIso/tileIsoConfig.ts",
  "libs/server/config/tests/voxel_building_pipeline_test.ts  =>  iso-config/generator-building/shed_a.json",
  // An engine test that reads a real config of the game (it could use a fixture).
  "libs/engine/generator/map/tests/deposits_test.ts  =>  iso-config/generator-map/bois-vallee",
];

Deno.test("structure: no new broken import between modules", async () => {
  const bad = await brokenImports();
  const fresh = bad.filter((b) => !KNOWN.includes(b));
  const fixed = KNOWN.filter((b) => !bad.includes(b));
  assertEquals(fresh, [], "new broken imports: fix them (see SKILL-clean-structure.md)");
  assertEquals(fixed, [], "fixed: remove these from KNOWN");
});
