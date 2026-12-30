/**
 * Map generator config: the game's defaults, the field specs (labels, ranges,
 * hints: used by the inspector and the checks), the checks and the stable
 * JSON format of each file. Pure: runs in the browser, the worker, the server
 * and the tests.
 *
 * Defaults are the values hard-coded in iso-game/map/factory (and its data/):
 * tests/map_test.ts checks that the default config makes the game's tiles.
 */
export { type MapField, WORLD_FIELDS, NOISE_INFO, PEAK_OPTIONAL, PEAK_FIELDS, CURVE_FIELDS, RELIEF_FIELDS, BIOME_FIELDS, CLIMATE_FIELDS, SPECIAL_INFO, LVL_TYPES } from "./conf/fields.ts";
export { defaultMapConf } from "./conf/defaults.ts";
export { checkWorld, checkNoise } from "./conf/checker.ts";
export { checkRelief } from "./conf/checkRelief.ts";
export { checkColorExpr, checkBiomes, checkItems, checkMapConf, parseMapFiles } from "./conf/checkContent.ts";
export { inline, formatMapFile, formatMapFiles } from "./conf/format.ts";
export { NO_CLIMATE } from "./terrain/climate.ts";
