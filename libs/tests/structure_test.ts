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

/** Broken imports still left (19/12/2026), `file  =>  target`. The game-world3d -> libs/3d-web lines go away when game-world3d moves to iso-3d/ (plan step 3b). */
const KNOWN: string[] = [
  "apps/asset-voxel-env/tools/format.ts  =>  iso-config/asset-voxel-env",
  "apps/game-world3d/web/actors.ts  =>  iso-game/world/entity/cityEntity.ts",
  "apps/game-world3d/web/actors.ts  =>  iso-game/world/world.ts",
  "apps/game-world3d/web/actors.ts  =>  libs/3d-web/character/buildCharacter.ts",
  "apps/game-world3d/web/actors.ts  =>  libs/3d-web/character/constants.ts",
  "apps/game-world3d/web/actors.ts  =>  libs/3d-web/character/partStyle.ts",
  "apps/game-world3d/web/actors.ts  =>  libs/3d-web/character/pose.ts",
  "apps/game-world3d/web/actors.ts  =>  libs/3d-web/character/presets.ts",
  "apps/game-world3d/web/actors.ts  =>  libs/3d-web/character/species.ts",
  "apps/game-world3d/web/actors.ts  =>  libs/3d-web/character/types.ts",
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
  "apps/game-world3d/web/player.ts  =>  libs/3d-web/character/constants.ts",
  "apps/game-world3d/web/player.ts  =>  libs/3d-web/character/pose.ts",
  "apps/game-world3d/web/player.ts  =>  libs/3d-web/character/types.ts",
  "apps/game-world3d/web/player.ts  =>  three",
  "apps/game-world3d/web/scene.ts  =>  three",
  "apps/game-world3d/web/scene.ts  =>  three/addons/controls/OrbitControls.js",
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
  // The game on top of the engine (apps/game-world3d/web/game/*, our additions) and its 3D look files.
  // Written down on purpose, not hidden: they leave with the rest of game-world3d at step 3b (REFACTOR-PLAN.md).
  "apps/game-world3d/web/actors.ts  =>  libs/3d-web/look/cloth.ts",
  "apps/game-world3d/web/effects.ts  =>  libs/3d-web/look/light.ts",
  "apps/game-world3d/web/flora.ts  =>  libs/3d-web/look/leaves.ts",
  "apps/game-world3d/web/flora.ts  =>  libs/3d-web/look/light.ts",
  "apps/game-world3d/web/game/badges.ts  =>  three",
  "apps/game-world3d/web/game/buildIcons.ts  =>  three",
  "apps/game-world3d/web/game/flags.ts  =>  three",
  "apps/game-world3d/web/game/gameView.ts  =>  three",
  "apps/game-world3d/web/game/logPath.ts  =>  three",
  "apps/game-world3d/web/game/plantFx.ts  =>  three",
  "apps/game-world3d/web/game/topview.ts  =>  three",
  "apps/game-world3d/web/game/works.ts  =>  libs/3d-web/character/pose.ts",
  "apps/game-world3d/web/game/works.ts  =>  libs/3d-web/character/species.ts",
  "apps/game-world3d/web/game/works.ts  =>  libs/3d-web/character/types.ts",
  "apps/game-world3d/web/game/works.ts  =>  libs/3d-web/look/fire.ts",
  "apps/game-world3d/web/game/works.ts  =>  three",
  "apps/game-world3d/web/effects.ts  =>  libs/3d-web/look/daylight.ts",
  "apps/game-world3d/web/fall.ts  =>  libs/3d-web/look/season.ts",
  "apps/game-world3d/web/fall.ts  =>  three",
  "apps/game-world3d/web/flora.ts  =>  libs/3d-web/look/season.ts",
  "apps/game-world3d/web/groundFx.ts  =>  libs/3d-web/look/light.ts",
  "apps/game-world3d/web/groundFx.ts  =>  libs/3d-web/look/season.ts",
  "apps/game-world3d/web/oreFx.ts  =>  libs/3d-web/look/light.ts",
  "apps/game-world3d/web/oreFx.ts  =>  three",
  "apps/game-world3d/web/scene.ts  =>  libs/3d-web/look/daylight.ts",
  "apps/game-world3d/web/scene.ts  =>  libs/3d-web/look/fire.ts",
  "apps/game-world3d/web/scene.ts  =>  libs/3d-web/look/grass.ts",
  "apps/game-world3d/web/scene.ts  =>  libs/3d-web/look/light.ts",
  "apps/game-world3d/web/scene.ts  =>  libs/3d-web/look/season.ts",
  "apps/game-world3d/web/scene.ts  =>  libs/3d-web/look/sky.ts",
  "apps/game-world3d/web/wallFx.ts  =>  libs/3d-web/look/light.ts",
  "apps/game-world3d/web/wallFx.ts  =>  three",
  // Two engine tests that read a real config of the game (they could use a fixture).
  "libs/engine/game/tests/ressources_test.ts  =>  iso-config/game-rules/prehistoire.json",
  "libs/engine/generator/map/tests/deposits_test.ts  =>  iso-config/generator-map/bois-vallee",
];

Deno.test("structure: no new broken import between modules", async () => {
  const bad = await brokenImports();
  const fresh = bad.filter((b) => !KNOWN.includes(b));
  const fixed = KNOWN.filter((b) => !bad.includes(b));
  assertEquals(fresh, [], "new broken imports: fix them (see SKILL-clean-structure.md)");
  assertEquals(fixed, [], "fixed: remove these from KNOWN");
});
