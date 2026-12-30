/**
 * The config domains of iso-config/: each tool owns one (one folder), and each
 * says which domains it reads. The asset pipeline, for example:
 *
 *   asset-sheet-editor -> asset-composer -> asset-manager -> generator-map (biomes, items)
 *                                                         -> asset-building-kit -> building-config
 *
 * The only list of domains: the generic store, graph and bus get it from here.
 * A new domain: add it here, then its server handler (libs/server/registry.ts).
 */
import {
  ANIM_CONF_DIR,
  ASSET_CONF_DIR,
  BUILDING_CONF_DIR,
  BUILDING_GRAPH_DIR,
  BUILDING_KIT_DIR,
  BUILDING_RECIPE_DIR,
  BUILDING_THEME_DIR,
  CITY_CONF_DIR,
  COMPOSER_CONF_DIR,
  GAME_RULES_CONF_DIR,
  MAP_CONF_DIR,
  RIG_CONF_DIR,
  SHEET_EDITOR_CONF_DIR,
  SOUND_CONF_DIR,
  VOXEL_BUILDING_KITS_DIR,
  VOXEL_ENV_MODELS_DIR,
  VOXEL_ENV_SHEETS_DIR,
  VOXEL_SINGLE_DIR,
} from "../config/paths.ts";

import { type ConfigDomainInfo, upstreamIn } from "../config/pipeline.ts";

/** Every domain, in pipeline order (a domain comes after the ones it depends on). */
export const CONFIG_DOMAIN_IDS = [
  "asset-voxel-model",
  "asset-voxel-env",
  "asset-voxel-building-kit",
  "asset-voxel-building",
  "asset-sheet-editor",
  "asset-composer",
  "asset-manager",
  "3d-rig",
  "generator-animation",
  "generator-map",
  "generator-building-theme",
  "generator-building-recipe",
  "generator-building-graph",
  "asset-building-kit",
  "building-config",
  "generator-city",
  "game-rules",
  "game-sounds",
] as const;

export type DomainId = typeof CONFIG_DOMAIN_IDS[number];

export const CONFIG_DOMAINS: Record<DomainId, ConfigDomainInfo> = {
  // Voxel Environment: a sheet reads the models it cites (READS); its PNG goes into img/asset-gen (step 6).
  "asset-voxel-model": { dir: VOXEL_ENV_MODELS_DIR, label: "Voxel Env models", dependsOn: [] },
  "asset-voxel-env": { dir: VOXEL_ENV_SHEETS_DIR, label: "Voxel Env sheets", dependsOn: ["asset-voxel-model"] },
  // 3D building kits: each is drawn in 2D: its PNGs are in img/asset-gen/voxel-kit.
  "asset-voxel-building-kit": { dir: VOXEL_BUILDING_KITS_DIR, label: "Voxel Building Kits", dependsOn: ["asset-voxel-model"] },
  // Colours, materials and numbers laid over the recipes of the single buildings: read by the 3D game and their 2D export.
  "asset-voxel-building": { dir: VOXEL_SINGLE_DIR, label: "Voxel Building", dependsOn: [] },
  "asset-sheet-editor": { dir: SHEET_EDITOR_CONF_DIR, label: "Sheet Editor", dependsOn: [] },
  "asset-composer": { dir: COMPOSER_CONF_DIR, label: "Row Composer", dependsOn: ["asset-sheet-editor"] },
  "asset-manager": { dir: ASSET_CONF_DIR, label: "Asset Manager", dependsOn: ["asset-composer"] },
  "3d-rig": { dir: RIG_CONF_DIR, label: "Voxel Rigger look", dependsOn: [] },
  "generator-animation": { dir: ANIM_CONF_DIR, label: "Animation Variants", dependsOn: [] },
  "generator-map": {
    dir: MAP_CONF_DIR,
    label: "Map Generator",
    dependsOn: ["asset-manager"],
    parts: ["world", "noise", "relief", "biomes", "items"],
  },
  // Recipe compiler: inputs of the tool that writes buildings (not buildings themselves).
  "generator-building-theme": { dir: BUILDING_THEME_DIR, label: "Building Themes", dependsOn: [] },
  "generator-building-recipe": { dir: BUILDING_RECIPE_DIR, label: "Building Recipes", dependsOn: [] },
  // A building: a graph (what may grow) + a 2D and a 3D kit per layer + colours + growth steps. Nothing is copied:
  // the game gets them assembled (@iso-engine/generator/building/assemble).
  "generator-building-graph": { dir: BUILDING_GRAPH_DIR, label: "Building Graphs", dependsOn: [] },
  "asset-building-kit": { dir: BUILDING_KIT_DIR, label: "Building Kits", dependsOn: ["asset-manager"] },
  "building-config": {
    dir: BUILDING_CONF_DIR,
    label: "Buildings",
    dependsOn: ["generator-building-graph", "asset-building-kit", "asset-voxel-building-kit"],
  },
  "generator-city": { dir: CITY_CONF_DIR, label: "City Generator", dependsOn: ["generator-map", "building-config"] },
  // Game rules: numbers and texts of the game, read by nothing else (the game worker and the page fetch them).
  "game-rules": { dir: GAME_RULES_CONF_DIR, label: "Game Rules", dependsOn: [] },
  // Sounds: recipes of the Atelier de sons, rendered by the game page.
  "game-sounds": { dir: SOUND_CONF_DIR, label: "Game Sounds", dependsOn: [] },
};

export const isConfigDomain = (id: string): id is DomainId => (CONFIG_DOMAIN_IDS as readonly string[]).includes(id);

export const domainInfo = (id: string): ConfigDomainInfo => CONFIG_DOMAINS[id as DomainId];

/** Every domain `id` reads, directly or not (not `id` itself), in pipeline order. */
export const upstreamOf = (id: string): string[] => upstreamIn(CONFIG_DOMAINS, id);

/** Every domain that reads `id`, directly or not (not `id` itself), in pipeline order. */
export const downstreamOf = (id: string): DomainId[] => CONFIG_DOMAIN_IDS.filter((d) => upstreamOf(d).includes(id));

/** `id` and every domain upstream of it: what can change what `id` means. */
export const affecting = (id: string): string[] => [...upstreamOf(id), id];
