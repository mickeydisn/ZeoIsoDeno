/** What the page's generator answers to a growing building, asked at once. */
import { grow } from "../../engine/generator/building/grow/grow.ts";
import { normalizeConfig } from "../../engine/generator/building/config/normalize.ts";
import { BUILDINGS } from "../../engine/generator/building/tests/buildings.ts";
import type { GrowAsk } from "../../engine/game/growing/types.ts";
import type { BuildDef } from "../../engine/game/types.ts";

const configs = new Map<string, ReturnType<typeof normalizeConfig>>();

export const generate = (def: BuildDef, ask: GrowAsk) => {
  const id = def.grows!.config;
  if (!configs.has(id)) configs.set(id, normalizeConfig(structuredClone(BUILDINGS[id])));
  return grow(configs.get(id)!, ask);
};
