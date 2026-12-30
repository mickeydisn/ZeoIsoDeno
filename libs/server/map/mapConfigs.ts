/**
 * Map config folders on the server: iso-config/generator-map/<name>/, one JSON file
 * per step. Read by the Map Generator (apps/generator-map/configFiles.ts), the
 * City Generator (apps/generator-city/).
 */
import { MAP_CONF_DIR } from "@iso-engine/config/paths.ts";
import type { MapFiles } from "@iso-engine/generator/map/types.ts";
import { configStore } from "../config/index.ts";

/** The folder iso-config/generator-map/. */
export const MAP_CONFIG_DIR = configStore.dirOf("generator-map");

/**
 * The files of every config folder, by name (default first). A missing file is left out: the client
 * takes the defaults and reports it. The store first writes the game's values in default/ for each file missing there.
 */
export const readMapConfigs = (): Promise<Record<string, Partial<MapFiles>>> =>
  configStore.texts<Record<string, string>>("generator-map");
