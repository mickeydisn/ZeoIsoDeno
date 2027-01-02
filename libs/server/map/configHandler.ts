/** How the store checks and formats a map generator config (a folder of five files). */
import { isObject } from "@iso-engine/core/json.ts";
import { defaultMapConf, formatMapFiles, parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { MAP_TEMPLATE } from "@iso-engine/generator/map/viewer/model.ts";
import { MAP_FILES, type MapFiles } from "@iso-engine/generator/map/types.ts";
import { joinErrors } from "../config/handler.ts";
import type { DomainHandler } from "../config/store.ts";

const mapGenerator: DomainHandler = {
  /** `value`: { world, noise, relief, biomes, items }, each the parsed JSON of its file. Every file must be valid. */
  prepare(_name, value) {
    if (!isObject(value)) {
      return { error: `expected { ${MAP_FILES.join(", ")} }` };
    }
    const texts: Partial<MapFiles> = {};
    for (const k of MAP_FILES) {
      if (value[k] === undefined) return { error: `${k}.json: missing` };
      texts[k] = JSON.stringify(value[k]);
    }
    const { conf, problems } = parseMapFiles(texts);
    return problems.length
      ? { error: joinErrors(problems) }
      : { text: { ...formatMapFiles(conf) } };
  },
  seeds: { [MAP_TEMPLATE]: () => ({ ...formatMapFiles(defaultMapConf()) }) },
  locked: [MAP_TEMPLATE],
};

export const MAP_HANDLERS = { "generator-map": mapGenerator };
