/**
 * The config domains of iso-config/ and how they feed each other.
 *
 * Each tool owns one domain (one folder of iso-config/), and each domain says
 * which domains it reads (`dependsOn`). The asset pipeline, for example:
 *
 *   asset-sheet-editor -> asset-composer -> asset-manager -> generator-map (biomes, items)
 *                                                         -> asset-building-kit -> building-config
 *
 * A tool listens to the changes "affecting" it (its own domain and every
 * domain upstream of it): see ConfigFilter in bus.ts.
 *
 * Browser-safe: no Deno API here (the store, the routes and the web client
 * all use it).
 */
import {
  ANIM_CONF_DIR,
  ASSET_CONF_DIR,
  BUILDING_CONF_DIR,
  BUILDING_GRAPH_DIR,
  BUILDING_KIT_DIR,
  CITY_CONF_DIR,
  COMPOSER_CONF_DIR,
  GAME_RULES_CONF_DIR,
  MAP_CONF_DIR,
  SHEET_EDITOR_CONF_DIR,
  VOXEL_BUILDING_KITS_DIR,
  VOXEL_ENV_MODELS_DIR,
  VOXEL_ENV_SHEETS_DIR,
} from "./paths.ts";

/** Every domain, in pipeline order (a domain comes after the ones it depends on). */
export const CONFIG_DOMAIN_IDS = [
  "asset-voxel-model",
  "asset-voxel-env",
  "asset-voxel-building-kit",
  "asset-sheet-editor",
  "asset-composer",
  "asset-manager",
  "generator-animation",
  "generator-map",
  "generator-building-graph",
  "asset-building-kit",
  "building-config",
  "generator-city",
  "game-rules",
] as const;

export type ConfigDomainId = typeof CONFIG_DOMAIN_IDS[number];

export interface ConfigDomainInfo {
  /** Folder of the domain, relative to the repository root. */
  dir: string;
  /** Shown in logs and UIs. */
  label: string;
  /** The domains this one reads: a change there may change what this one means. */
  dependsOn: readonly ConfigDomainId[];
  /**
   * Files of a config, when a config is a folder (<dir>/<name>/<part>.json);
   * absent: a config is one file, <dir>/<name>.json.
   */
  parts?: readonly string[];
}

export const CONFIG_DOMAINS: Record<ConfigDomainId, ConfigDomainInfo> = {
  // Voxel Environment: a sheet reads the models it cites (READS); its PNG goes into img/asset-gen (step 6).
  "asset-voxel-model": { dir: VOXEL_ENV_MODELS_DIR, label: "Voxel Env models", dependsOn: [] },
  "asset-voxel-env": { dir: VOXEL_ENV_SHEETS_DIR, label: "Voxel Env sheets", dependsOn: ["asset-voxel-model"] },
  // 3D building kits: one drawn in 2D (its `in2d`) has its PNG in img/asset-gen/voxel-kit.
  "asset-voxel-building-kit": { dir: VOXEL_BUILDING_KITS_DIR, label: "Voxel Building Kits", dependsOn: ["asset-voxel-model"] },
  "asset-sheet-editor": { dir: SHEET_EDITOR_CONF_DIR, label: "Sheet Editor", dependsOn: [] },
  "asset-composer": { dir: COMPOSER_CONF_DIR, label: "Row Composer", dependsOn: ["asset-sheet-editor"] },
  "asset-manager": { dir: ASSET_CONF_DIR, label: "Asset Manager", dependsOn: ["asset-composer"] },
  "generator-animation": { dir: ANIM_CONF_DIR, label: "Animation Variants", dependsOn: [] },
  "generator-map": {
    dir: MAP_CONF_DIR,
    label: "Map Generator",
    dependsOn: ["asset-manager"],
    parts: ["world", "noise", "relief", "biomes", "items"],
  },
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
};

export const isConfigDomain = (id: string): id is ConfigDomainId => (CONFIG_DOMAIN_IDS as readonly string[]).includes(id);

export const domainInfo = (id: ConfigDomainId): ConfigDomainInfo => CONFIG_DOMAINS[id];

/** A config name (file or folder name, no .json): letters, digits, _ and -. Same rule as ASSET_CONF_NAME. */
export const CONFIG_NAME = /^[A-Za-z0-9_-]{1,64}$/;

/** Every domain `id` reads, directly or not (not `id` itself), in pipeline order. */
export function upstreamOf(id: ConfigDomainId): ConfigDomainId[] {
  const seen = new Set<ConfigDomainId>();
  const visit = (d: ConfigDomainId) => {
    for (const up of domainInfo(d).dependsOn) {
      if (!seen.has(up)) {
        seen.add(up);
        visit(up);
      }
    }
  };
  visit(id);
  return CONFIG_DOMAIN_IDS.filter((d) => seen.has(d));
}

/** Every domain that reads `id`, directly or not (not `id` itself), in pipeline order. */
export const downstreamOf = (id: ConfigDomainId): ConfigDomainId[] =>
  CONFIG_DOMAIN_IDS.filter((d) => upstreamOf(d).includes(id));

/** `id` and every domain upstream of it: what can change what `id` means. */
export const affecting = (id: ConfigDomainId): ConfigDomainId[] => [...upstreamOf(id), id];
