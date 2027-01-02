/** The map config the game generates its terrain with: read from the server (the Map Generator's API). */
import { defaultMapConf, parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { MAP_TEMPLATE } from "@iso-engine/generator/map/viewer/model.ts";
import { MAP_FILES, type MapConf, type MapFiles } from "@iso-engine/generator/map/types.ts";
import { log } from "@iso-engine/core/log.ts";

/**
 * The map config the game runs on: iso-config/generator-map/default, from the
 * server (the page and the worker have no disk). The game's defaults when the
 * server cannot answer or the files are bad.
 */
export async function loadMapConf(
  baseUrl: string,
  name = MAP_TEMPLATE,
): Promise<MapConf> {
  try {
    const response = await fetch(`${baseUrl}/generator-map/api/state`);
    if (!response.ok) throw new Error(`status ${response.status}`);
    const { configs } = await response.json() as {
      configs: Record<string, Partial<MapFiles>>;
    };
    const files = configs[name];
    if (!files || MAP_FILES.some((k) => typeof files[k] !== "string")) {
      throw new Error(`no complete config "${name}"`);
    }
    const { conf, problems } = parseMapFiles(files);
    if (problems.length) {
      log.warn(
        `[GeneratorSource] map config "${name}": ${problems.join("; ")}`,
      );
    }
    return conf;
  } catch (e) {
    log.warn("[GeneratorSource] map config not loaded, using the defaults:", e);
    return defaultMapConf();
  }
}
