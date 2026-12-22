/** How the store checks and formats a city config. */
import { defaultCityConf, formatCityConf } from "@iso-engine/generator/city/conf.ts";
import { prepareConfig as prepareCityConfig } from "@iso-engine/generator/city/model.ts";
import type { DomainHandler } from "../config/store.ts";

const city: DomainHandler = {
  prepare(_name, value) {
    const ready = prepareCityConfig(JSON.stringify(value));
    return "error" in ready ? ready : { text: ready.text };
  },
  seeds: {
    default: () => {
      const conf = defaultCityConf();
      conf.description =
        "The game's DEFAULT_CITY_PARAM (@iso-engine/generator/city/conf.ts).";
      return formatCityConf(conf);
    },
  },
  locked: ["default"],
};

export const CITY_HANDLERS = { "generator-city": city };
