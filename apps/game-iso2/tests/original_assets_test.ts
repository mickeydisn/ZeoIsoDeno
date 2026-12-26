/**
 * The game worker (apps/game-iso, and its copy today) loads every asset group that is not
 * `lazy`: this is the list it loaded when Iso game 2 started. A new sheet made for Iso game 2
 * sets `"lazy": true` in its config, so the picture and the load time of apps/game-iso stay
 * the same. A group added on purpose for apps/game-iso: add it to the list.
 *
 *   deno test -A apps/game-iso2/tests
 */
import { assertEquals } from "@std/assert";
import { AssetLoaderOpti } from "@iso-game/render/asset/assetLoaderOpti.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { readAssetConfFiles } from "../../../libs/server/asset/assetConfigFiles.ts";

const LOADED = [
  "3d-corridor_panel", "3d-corridor_panel-colony", "3d-corridor_panel-frontier",
  "3d-corridor_panel-glass", "3d-corridor_panel-hazard", "3d-corridor_panel-solar",
  "3d-corridor_panel-stone", "3d-corridor_panel-timber", "3d-craft1_base", "3d-craft1_hearth",
  "3d-craft1_school", "3d-craft1_slab", "3d-craft1_store", "3d-craft1_worker", "3d-craft1_yard",
  "3d-craft2_base", "3d-craft2_carpenter", "3d-craft2_carpenter_sign", "3d-craft2_engraver",
  "3d-craft2_engraver_sign", "3d-craft2_grinder", "3d-craft2_grinder_sign", "3d-craft2_kiln",
  "3d-craft2_kiln_sign", "3d-craft2_loom", "3d-craft2_loom_sign", "3d-craft2_path",
  "3d-craft2_ropewalk", "3d-craft2_ropewalk_sign", "3d-craft2_smelter", "3d-craft2_smelter_sign",
  "3d-craft2_stonecutter", "3d-craft2_stonecutter_sign", "3d-craft2_tarpit",
  "3d-craft2_tarpit_sign", "3d-craft2_worker", "3d-craft2_yard",
  "3d-craft3_alchemist", "3d-craft3_alchemist_sign", "3d-craft3_bakery", "3d-craft3_bakery_sign",
  "3d-craft3_base", "3d-craft3_forge", "3d-craft3_forge_sign", "3d-craft3_framer",
  "3d-craft3_framer_sign", "3d-craft3_path", "3d-craft3_smelter", "3d-craft3_smelter_sign",
  "3d-craft3_worker", "3d-craft3_yard",
  "3d-craft4_book", "3d-craft4_canteen", "3d-craft4_cone", "3d-craft4_cone_b", "3d-craft4_crane",
  "3d-craft4_gallery", "3d-craft4_ground", "3d-craft4_ground_b", "3d-craft4_hall", "3d-craft4_hall_b",
  "3d-craft4_hall_c", "3d-craft4_hall_d", "3d-craft4_mill", "3d-craft4_paper", "3d-craft4_plants",
  "3d-craft4_sails", "3d-craft4_sails_b", "3d-craft4_salt", "3d-craft4_sand", "3d-craft4_sign", "3d-craft4_steel",
  "3d-craft4_steel_b", "3d-craft4_thing", "3d-craft4_works", "3d-craft4_works_b", "3d-craft4_works_c",
  "3d-farm2_base", "3d-farm2_field", "3d-farm2_field_sign", "3d-farm2_garden",
  "3d-farm2_goat", "3d-farm2_goat_sign", "3d-farm2_grove", "3d-farm2_grove_sign", "3d-farm2_henhouse", "3d-farm2_henhouse_sign",
  "3d-farm2_kitchen", "3d-farm2_kitchen_sign", "3d-farm2_nursery", "3d-farm2_nursery_sign",
  "3d-farm2_path", "3d-farm2_reaper", "3d-farm2_sheep", "3d-farm2_sheep_sign",
  "3d-farm2_smokehouse", "3d-farm2_smokehouse_sign", "3d-farm2_stable", "3d-farm2_stable_sign",
  "3d-farm2_worker", "3d-farm2_yard",
  "3d-fence_colony",
  "3d-fence_glass", "3d-fence_hazard", "3d-fence_mesh", "3d-fence_panel",
  "3d-fence_panel-frontier", "3d-fence_rails", "3d-fence_rails-timber", "3d-fence_solar",
  "3d-fence_stone", "3d-harvest_camp", "3d-harvest_fibre", "3d-harvest_flax", "3d-harvest_gather", "3d-harvest_hunt",
  "3d-harvest_nursery",
  "3d-harvest_root", "3d-harvest_stone", "3d-harvest_trap", "3d-harvest_worker",
  "3d-harvest_yard", "3d-home1_ground", "3d-home1_hearth", "3d-home1_hearth_b", "3d-home1_hut", "3d-home1_longhut",
  "3d-home1_oval", "3d-home1_patch", "3d-home1_pit", "3d-home1_plants", "3d-home1_racks", "3d-home1_shade",
  "3d-home1_sign", "3d-home1_thing", "3d-home1_twin", "3d-home2_cabin", "3d-home2_cabin_b",
  "3d-home2_gallery", "3d-home2_garden", "3d-home2_ground", "3d-home2_hall", "3d-home2_lodge",
  "3d-home2_lodge_b", "3d-home2_orchard", "3d-home2_plants", "3d-home2_porch", "3d-home2_shed",
  "3d-home2_sign", "3d-home2_thing", "3d-home2_well", "3d-home2_well_b", "3d-home3_gallery", "3d-home3_gate",
  "3d-home3_gate_b", "3d-home3_ground", "3d-home3_house", "3d-home3_house_b", "3d-home3_orchard",
  "3d-home3_plants", "3d-home3_plot", "3d-home3_plot_b", "3d-home3_sign", "3d-home3_thing", "3d-home3_turret",
  "3d-home3_wing", "3d-home3_wing_b", "3d-home3_work", "3d-home3_work_b", "3d-home4_cafe", "3d-home4_gallery",
  "3d-home4_garden", "3d-home4_gate", "3d-home4_gate_b", "3d-home4_ground", "3d-home4_plants",
  "3d-home4_sign", "3d-home4_square", "3d-home4_square_b", "3d-home4_step", "3d-home4_step_b",
  "3d-home4_tall", "3d-home4_tall_b", "3d-home4_terrace", "3d-home4_terrace_b", "3d-home4_thing",
  "3d-home4_town", "3d-home4_town_b", "3d-home4_turret",
  "3d-house2_fence", "3d-house2_high", "3d-house2_low", "3d-house2_mid", "3d-house2_yard", "3d-house3_fence", "3d-house3_high", "3d-house3_low", "3d-house3_mid", "3d-house3_yard", "3d-house4_high",
  "3d-house_cabane", "3d-house_cabane-cabane-a", "3d-house_colombage_essai",
  "3d-house_colombage_essai-colombage-essai", "3d-house_colony", "3d-house_colony-colony",
  "3d-house_colony-colony-2", "3d-house_colony-dome", "3d-house_frontier",
  "3d-house_frontier-frontier", "3d-house_frontier-frontier-2", "3d-house_frontier-grey",
  "3d-house_glass", "3d-house_glass-glass", "3d-house_glass-glass-2", "3d-house_hazard",
  "3d-house_hazard-hazard", "3d-house_hazard-hazard-2", "3d-house_panel", "3d-house_solar",
  "3d-house_solar-solar", "3d-house_solar-solar-2", "3d-house_stone", "3d-house_stone-stone",
  "3d-house_stone-stone-2", "3d-house_tech", "3d-house_tech-tech", "3d-house_tech-tech-2",
  "3d-house_timber", "3d-house_timber-timber", "3d-house_timber-timber-2", "3d-hut_hides",
  "3d-hut_hides-hutte-a", "3d-hut_mammoth", "3d-hut_mammoth-hutte-c", "3d-hut_tipi",
  "3d-hut_tipi-hutte-b",
  "3d-research1_circle", "3d-research1_circle_b", "3d-research1_elder", "3d-research1_ground", "3d-research1_hides",
  "3d-research1_niche", "3d-research1_plants", "3d-research1_rack", "3d-research1_sign", "3d-research1_stars",
  "3d-research1_thing", "3d-research1_trees", "3d-research2_gallery", "3d-research2_garden", "3d-research2_garden_b",
  "3d-research2_ground", "3d-research2_hives", "3d-research2_inks", "3d-research2_long", "3d-research2_long_b",
  "3d-research2_plants", "3d-research2_sign", "3d-research2_tablets", "3d-research2_thing", "3d-research2_tower",
  "3d-research3_alchemy", "3d-research3_desks", "3d-research3_gallery", "3d-research3_garth", "3d-research3_garth_b",
  "3d-research3_ground", "3d-research3_herbs", "3d-research3_library", "3d-research3_loft", "3d-research3_plants",
  "3d-research3_script", "3d-research3_script_b", "3d-research3_sign", "3d-research3_thing", "3d-research4_court",
  "3d-research4_court_b", "3d-research4_dome", "3d-research4_dome_b", "3d-research4_gallery", "3d-research4_glass",
  "3d-research4_ground", "3d-research4_plants", "3d-research4_scope", "3d-research4_sign", "3d-research4_theatre",
  "3d-research4_thing", "3d-research4_wing", "3d-research4_wing_b",
  "3d-store1_base", "3d-store1_bench", "3d-store1_fence", "3d-store1_path", "3d-store1_pile", "3d-store1_relay", "3d-store1_relay_sign", "3d-store1_reserve", "3d-store1_reserve_sign", "3d-store1_way", "3d-store1_well", "3d-store1_worker", "3d-store1_yard", "3d-store2_base", "3d-store2_bench", "3d-store2_fence", "3d-store2_granary", "3d-store2_granary_sign", "3d-store2_lamp", "3d-store2_loft", "3d-store2_loft_sign", "3d-store2_path", "3d-store2_pile", "3d-store2_relay", "3d-store2_relay_sign", "3d-store2_reserve", "3d-store2_reserve_sign", "3d-store2_way", "3d-store2_well", "3d-store2_worker", "3d-store2_yard", "3d-store3_fence", "3d-store3_high", "3d-store3_low", "3d-store3_mid", "3d-store3_yard",
  "3d-warehouse3_barn", "3d-warehouse3_barn_goods", "3d-warehouse3_barn_top", "3d-warehouse3_base",
  "3d-warehouse3_bench", "3d-warehouse3_carts", "3d-warehouse3_carts_goods", "3d-warehouse3_carts_top",
  "3d-warehouse3_fence", "3d-warehouse3_gear", "3d-warehouse3_lamp", "3d-warehouse3_lean",
  "3d-warehouse3_link", "3d-warehouse3_path", "3d-warehouse3_relay", "3d-warehouse3_relay_sign",
  "3d-warehouse3_strong", "3d-warehouse3_strong_goods", "3d-warehouse3_strong_top", "3d-warehouse3_timber",
  "3d-warehouse3_timber_goods", "3d-warehouse3_timber_top", "3d-warehouse3_tree", "3d-warehouse3_way", "3d-warehouse3_well",
  "3d-warehouse3_yard", "3d-warehouse4_archive", "3d-warehouse4_base", "3d-warehouse4_bench",
  "3d-warehouse4_fence", "3d-warehouse4_gear", "3d-warehouse4_lamp", "3d-warehouse4_lean",
  "3d-warehouse4_link", "3d-warehouse4_market", "3d-warehouse4_market_goods", "3d-warehouse4_market_top",
  "3d-warehouse4_path", "3d-warehouse4_relay", "3d-warehouse4_relay_sign", "3d-warehouse4_salt",
  "3d-warehouse4_salt_goods", "3d-warehouse4_salt_top", "3d-warehouse4_tree", "3d-warehouse4_ware",
  "3d-warehouse4_ware_goods", "3d-warehouse4_ware_top", "3d-warehouse4_warelow", "3d-warehouse4_warelow_top", "3d-warehouse4_way",
  "3d-warehouse4_well", "3d-warehouse4_yard",
  "3d-yard_camp", "3d-yard_colombage", "3d-yard_colombage-colombage-essai",
  "3d-yard_colombage_garden", "3d-yard_colombage_garden-colombage-essai", "3d-yard_colony",
  "3d-yard_crates", "3d-yard_crops", "3d-yard_frontier", "3d-yard_garden", "3d-yard_glass",
  "3d-yard_hazard", "3d-yard_prehistory", "3d-yard_rocks", "3d-yard_solar", "3d-yard_stone",
  "3d-yard_timber", "AstroBase", "AstroPlatform", "AstroRocket", "Fence-A", "Fence-B", "Fence-C",
  "Fences", "Gemini2_G2_1", "Gemini2_G3_1", "Gemini2_G4_1", "Gemini2_G5_1", "Gemini2_G6_1",
  "Gemini_Arme", "Gemini_Box", "Gemini_Drone", "Gemini_Item", "Gemini_ItemOther",
  "Gemini_Organic", "Grok-Clean-1", "ItemBlob", "ItemCube", "ItemGrave", "ItemOther", "ItemPilar",
  "ItemPilar_2", "ItemRandom", "ItemTech", "NatureFlower", "NatureRock", "NatureTree", "Other",
  "PersoCity", "Roof-A", "Roof-B", "Roof-C", "Roof-Dome", "Town1", "Town2", "Train",
  "TunnelCorner", "TunnelDoor", "TunnelPath", "TunnelTJoin", "TunnelXJoin", "VoxFlower",
  "VoxRock", "VoxTree", "Walk-Door", "Wall", "Wall-A", "Wall-B", "Wall-Cube", "perso-emo",
  "perso-move", "perso-render-action", "perso-render-emote", "perso-render-move", "vb_arcology_a",
  "vb_arcology_b", "vb_bastion_a", "vb_bastion_b", "vb_bastion_c", "vb_burrow_a", "vb_burrow_b",
  "vb_burrow_c", "vb_cabane_a", "vb_cabane_b", "vb_cargo_depot_a", "vb_citadel_a", "vb_citadel_b",
  "vb_citadel_c", "vb_colombage_essai", "vb_cottage_a", "vb_cottage_b", "vb_cottage_c",
  "vb_default", "vb_dome_colony_a", "vb_greenhouse_farm_a", "vb_hamlet_a", "vb_hamlet_b",
  "vb_hamlet_c", "vb_homestead_a", "vb_homestead_b", "vb_hutte_a", "vb_hutte_b", "vb_hutte_c",
  "vb_keep_a", "vb_keep_b", "vb_keep_c", "vb_manor_a", "vb_manor_b", "vb_manor_c", "vb_outpost_a",
  "vb_outpost_b", "vb_outpost_c", "vb_security_post_a", "vb_shed_a", "vb_shed_b", "vb_terrace_a",
  "vb_terrace_b", "vb_terrace_c", "vb_townhouse_a", "vb_townhouse_b", "vb_tunnel_hub_a",
  "vb_warren_a", "vb_warren_b", "vb_warren_c",
];

/** The groups `AssetLoaderOpti.create()` asks the sheets of, when the server answers `configs`. */
async function loadedOf(configs: TypeAssetGroupConfig[]): Promise<string[]> {
  const { fetch } = globalThis, { loadAssetFiles } = AssetLoaderOpti.prototype;
  let asked: TypeAssetGroupConfig[] = [];
  globalThis.fetch = () => Promise.resolve(Response.json(configs));
  AssetLoaderOpti.prototype.loadAssetFiles = (list) => Promise.resolve(void (asked = list));
  try {
    await AssetLoaderOpti.create();
  } finally {
    globalThis.fetch = fetch;
    AssetLoaderOpti.prototype.loadAssetFiles = loadAssetFiles;
  }
  return asked.map((g) => g.group).sort();
}

Deno.test("the game worker loads the same asset groups as before Iso game 2", async () => {
  const configs = (await readAssetConfFiles()).map((f) => f.config);
  assertEquals(await loadedOf(configs), LOADED);
});

Deno.test("a lazy group is not loaded with the whole list", async () => {
  const group = { group: "a", mgroup: "life", src: "a.png", images: [] };
  assertEquals(await loadedOf([group, { ...group, group: "b", lazy: true }]), ["a"]);
});
