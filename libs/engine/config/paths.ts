/**
 * App constants shared by the game (IsoGame), the tools (apps) and
 * the server. Browser-safe: no Deno API here, the game worker imports it.
 *
 * Paths are relative to the repository root (= the web root of webServer.ts).
 */

// ---------- server ----------

export const SERVER_PORT = 8090;

// ---------- folders ----------

/** Configuration root. */
export const CONF_DIR = "iso-config";
/** Game sounds: one recipe of the Atelier de sons per sound. */
export const SOUND_CONF_DIR = `${CONF_DIR}/game-sounds`;
/** Recorded music, named by age (1.ogg, 6.mp3...). The folder may be missing: the written pieces play. */
export const MUSIC_DIR = `${CONF_DIR}/game-music`;
/** Asset sheet configs: one JSON file per asset group (one PNG sheet). */
export const ASSET_CONF_DIR = `${CONF_DIR}/asset-manager`;
/** Building graphs: tiles, layers and links (what may grow). Nothing drawn. */
export const BUILDING_GRAPH_DIR = `${CONF_DIR}/generator-building-graph`;
/** 2D building kits: the pictures of each piece of a layer. */
export const BUILDING_KIT_DIR = `${CONF_DIR}/asset-building-kit`;
/** The buildings of the game: a graph, a kit per layer, colours and growth steps. */
export const BUILDING_CONF_DIR = `${CONF_DIR}/building-config`;
/**
 * Building recipes (recipe compiler, @iso-engine/generator/building/recipe/): catalogue.json
 * (the named layouts, as axes), themes/ and the banana3 roles. Not buildings themselves: kept
 * out of BUILDING_CONF_DIR, whose every file is a building.
 */
export const BUILDING_RECIPE_DIR = `${CONF_DIR}/generator-building-recipe`;
/** The themes of the recipe compiler: one <id>.json per look. */
export const BUILDING_THEME_DIR = `${BUILDING_RECIPE_DIR}/themes`;
/** The look of the Voxel Sprite Rigger (appearance.json). */
export const RIG_CONF_DIR = `${CONF_DIR}/3d-rig`;
/** Row Composer configs. */
export const COMPOSER_CONF_DIR = `${CONF_DIR}/asset-composer`;
/** Sheet Editor configs: one <dir>.json per folder of ASSET_GEN_DIRECTORY_PATH. */
export const SHEET_EDITOR_CONF_DIR = `${CONF_DIR}/asset-sheet-editor`;
/** Version written in every iso-config/asset-sheet-editor/*.json file. */
export const SHEET_EDITOR_CONF_VERSION = 1;
/**
 * City generator configs (City Config Editor): one JSON per city style, the
 * CityPathParam of @iso-engine/generator/city/conf.ts plus a version.
 */
export const CITY_CONF_DIR = `${CONF_DIR}/generator-city`;
/** Version written in every iso-config/generator-city/*.json file. */
export const CITY_CONF_VERSION = 1;

/**
 * Game rules (apps/game-rules): one JSON per age set, the Rules of @iso-engine/game/types.ts
 * (items, recipes, harvest, builds, objectives, research, texts).
 */
export const GAME_RULES_CONF_DIR = `${CONF_DIR}/game-rules`;

/**
 * Map generator configs (Map Generator app): one folder per map style, with
 * one JSON file per step of the terrain (world, noise, relief, biomes, items).
 * default/ holds the game's values (iso-game/map/factory).
 */
export const MAP_CONF_DIR = `${CONF_DIR}/generator-map`;
/** Version written in every iso-config/generator-map/<name>/*.json file. */
export const MAP_CONF_VERSION = 1;

/**
 * Animation variants (Animation Variants app, generator-animation): one JSON
 * per character variant: how to find each body part in the reference sheets
 * (colours, place in the body), and how to change it (colour, size, style).
 */
export const ANIM_CONF_DIR = `${CONF_DIR}/generator-animation`;
/** Version written in every iso-config/generator-animation/*.json file. */
export const ANIM_CONF_VERSION = 1;

/** Voxel Environment (apps/asset-voxel-env): models (recipes) and sheets (the PNGs made from them). */
export const VOXEL_ENV_CONF_DIR = `${CONF_DIR}/asset-voxel-env`;
export const VOXEL_ENV_MODELS_DIR = `${VOXEL_ENV_CONF_DIR}/models`;
export const VOXEL_ENV_SHEETS_DIR = `${VOXEL_ENV_CONF_DIR}/sheets`;
export const VOXEL_ENV_CONF_VERSION = 1;
/** Voxel Building (apps/asset-voxel-building): the edits of the single buildings. */
export const VOXEL_SINGLE_DIR = `${CONF_DIR}/asset-voxel-building`;
/** 3D building kits: a shape (a recipe and its settings) and its sets of colours. */
export const VOXEL_BUILDING_KITS_DIR = `${CONF_DIR}/asset-voxel-building-kit`;
export const VOXEL_BUILDING_CONF_VERSION = 1;
/** Reference animation sheets (anim layout: 8 direction rows of 4 frames) the variants are made from. */
export const ANIM_REF_DIR = "apps/generator-animation/image-reference";
/** Folder of ASSET_GEN_DIRECTORY_PATH a variant exports to, unless it names another. */
export const ANIM_EXPORT_DIR = "perso-variants";

/** Asset PNG sheets. A config's `src` is relative to this folder. */
export const ASSET_DIRECTORY_PATH = "img/asset-opti";
/**
 * Source sheets of the Row Composer. Each folder <dir> of it has a config
 * iso-config/asset-composer/<dir>.json that cuts its rows into groups and exports one
 * PNG per group into ASSET_DIRECTORY_PATH/<dir>/.
 */
export const ASSET_GEN_DIRECTORY_PATH = "img/asset-gen";
/**
 * The Sheet Editor writes <name>_fixed.png next to each <name>.png of
 * ASSET_GEN_DIRECTORY_PATH it modifies. The Row Composer then reads the fixed
 * file in place of the original, under the original name.
 */
export const ASSET_FIXED_SUFFIX = "_fixed";

// ---------- asset configs ----------

/** Version written in every iso-config/asset-manager/*.json file. */
export const ASSET_CONF_VERSION = 1;
/** GET: every asset group config, merged (used by the game's asset loader). */
export const ASSET_CONFIG_URL = "/api/asset-config";
/** A config file name (and asset group name): letters, digits, _ and -. */
export const ASSET_CONF_NAME = /^[A-Za-z0-9_-]{1,64}$/;

// ---------- asset sheet geometry ----------

export { ASSET_CELL_H, ASSET_CELL_W } from "../iso/placement.ts";

/**
 * Directions of the cells, by sheet layout (`imgType`):
 *  - default: one row per asset, columns NE NW SW SE, then N W S E when
 *    the image has `"8axes": true`;
 *  - perso: two rows per asset (first row, then the next one);
 *  - anim: eight rows per asset, one per direction (ASSET_DIRS_ANIM), each
 *    of ASSET_ANIM_FRAMES columns: the frames of its animation.
 */
export const ASSET_DIRS_4 = ["NE", "NW", "SW", "SE"] as const;
export const ASSET_DIRS_8_EXTRA = ["N", "W", "S", "E"] as const;
export const ASSET_DIRS_PERSO = [
  ["N", "S", "E", "W"],
  ["NW", "SW", "SE", "NE"],
] as const;
export const ASSET_DIRS_ANIM = [
  "N",
  "NE",
  "E",
  "SE",
  "S",
  "SW",
  "W",
  "NW",
] as const;
export const ASSET_ANIM_FRAMES = 4;
