/**
 * Structure rules of the repo (.agent/cleaner/SKILL-clean-structure.md, section 3).
 *
 * Runs .agent/cleaner/check-deps.ts. Today's broken imports are listed in KNOWN.
 * The test fails on a NEW broken import, and on a fixed one still listed:
 * when a refactor step fixes a link, remove its line here (the list only shrinks).
 * Same pattern as iso-game/tests/layers_test.ts.
 */
import { assertEquals } from "@std/assert";
import { brokenImports } from "../../.agent/cleaner/check-deps.ts";

/** Broken imports at the start of the clean-up (19/12/2026): `file  =>  target`. */
const KNOWN: string[] = [
  "apps/asset-voxel-building/configFiles.ts  =>  apps/asset-voxel-env/configFiles.ts",
  "apps/asset-voxel-env/tools/format.ts  =>  iso-config/asset-voxel-env",
  "apps/game-world/worldFiles.ts  =>  apps/generator-map/configFiles.ts",
  "apps/game-world3d/serve.ts  =>  apps/asset-voxel-env/configFiles.ts",
  "apps/game-world3d/serve.ts  =>  apps/game-world/worldFiles.ts",
  "apps/game-world3d/web/actors.ts  =>  apps/asset-voxel-rigger/web/client/animation/pose.ts",
  "apps/game-world3d/web/actors.ts  =>  apps/asset-voxel-rigger/web/client/animation/presets.ts",
  "apps/game-world3d/web/actors.ts  =>  apps/asset-voxel-rigger/web/client/character/buildCharacter.ts",
  "apps/game-world3d/web/actors.ts  =>  apps/asset-voxel-rigger/web/client/character/partStyle.ts",
  "apps/game-world3d/web/actors.ts  =>  apps/asset-voxel-rigger/web/client/character/species.ts",
  "apps/game-world3d/web/actors.ts  =>  apps/asset-voxel-rigger/web/client/constants.ts",
  "apps/game-world3d/web/actors.ts  =>  apps/asset-voxel-rigger/web/client/types.ts",
  "apps/game-world3d/web/actors.ts  =>  iso-game/world/entity/cityEntity.ts",
  "apps/game-world3d/web/actors.ts  =>  iso-game/world/world.ts",
  "apps/game-world3d/web/actors.ts  =>  three",
  "apps/game-world3d/web/chunks.ts  =>  three",
  "apps/game-world3d/web/effects.ts  =>  three",
  "apps/game-world3d/web/effects.ts  =>  three/addons/postprocessing/EffectComposer.js",
  "apps/game-world3d/web/effects.ts  =>  three/addons/postprocessing/RenderPass.js",
  "apps/game-world3d/web/effects.ts  =>  three/addons/postprocessing/ShaderPass.js",
  "apps/game-world3d/web/effects.ts  =>  three/addons/shaders/FXAAShader.js",
  "apps/game-world3d/web/flora.ts  =>  iso-game/render/asset/assetUtils.ts",
  "apps/game-world3d/web/flora.ts  =>  three",
  "apps/game-world3d/web/groundFx.ts  =>  three",
  "apps/game-world3d/web/mist.ts  =>  three",
  "apps/game-world3d/web/player.ts  =>  apps/asset-voxel-rigger/web/client/animation/pose.ts",
  "apps/game-world3d/web/player.ts  =>  apps/asset-voxel-rigger/web/client/constants.ts",
  "apps/game-world3d/web/player.ts  =>  apps/asset-voxel-rigger/web/client/types.ts",
  "apps/game-world3d/web/player.ts  =>  three",
  "apps/game-world3d/web/scene.ts  =>  three",
  "apps/game-world3d/web/scene.ts  =>  three/addons/controls/OrbitControls.js",
  "apps/generator-city/configFiles.ts  =>  apps/generator-map/configFiles.ts",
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
  "libs/engine/config/relations.ts  =>  libs/engine/asset/assetLabel.ts",
  "libs/engine/config/relations.ts  =>  libs/engine/asset/composer/summary.ts",
  "libs/engine/config/relations.ts  =>  libs/engine/asset/voxelBuilding/relations.ts",
  "libs/engine/config/relations.ts  =>  libs/engine/generator/building/assets/usage.ts",
  "libs/engine/generator/building/tests/assets_model_test.ts  =>  iso-config/generator-building",
  "libs/engine/generator/building/tests/recipe_compile_test.ts  =>  iso-config",
  "libs/engine/generator/building/tests/recipe_compile_test.ts  =>  iso-config/generator-building",
  "libs/engine/generator/building/tests/recipe_compile_test.ts  =>  iso-config/generator-building-recipe",
  "libs/engine/generator/building/tests/recipe_compile_test.ts  =>  iso-config/generator-building-recipe/catalogue.json",
  "libs/engine/generator/building/tests/usage_test.ts  =>  iso-config",
  "libs/engine/generator/building/tests/variants_test.ts  =>  iso-config/generator-building",
  "libs/engine/iso/tileOutline.ts  =>  libs/engine/asset/tileIso/tileIsoConfig.ts",
  "libs/engine/map/source.ts  =>  libs/engine/generator/map/conf.ts",
  "libs/engine/map/source.ts  =>  libs/engine/generator/map/generate.ts",
  "libs/engine/map/source.ts  =>  libs/engine/generator/map/model.ts",
  "libs/engine/map/source.ts  =>  libs/engine/generator/map/types.ts",
  "libs/engine/map/sync.ts  =>  libs/engine/world/api.ts",
  "libs/engine/map/sync.ts  =>  libs/engine/world/types.ts",
  "libs/engine/map/tileDelta.ts  =>  libs/engine/world/types.ts",
  "libs/server/config/tests/voxel_building_pipeline_test.ts  =>  iso-config/generator-building/shed_a.json",
  "libs/web/voxelEnvThree.ts  =>  three",
  "libs/web/voxelEnvThree.ts  =>  three/addons/controls/OrbitControls.js",
];

Deno.test("structure: no new broken import between modules", async () => {
  const bad = await brokenImports();
  const fresh = bad.filter((b) => !KNOWN.includes(b));
  const fixed = KNOWN.filter((b) => !bad.includes(b));
  assertEquals(fresh, [], "new broken imports: fix them (see SKILL-clean-structure.md)");
  assertEquals(fixed, [], "fixed: remove these from KNOWN");
});
