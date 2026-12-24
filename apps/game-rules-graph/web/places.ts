/**
 * Reads what the biomes of the cards need (the maps, the plants; reads only) and gives the answers,
 * each rule worked out once (libs/engine/game/harvestBiomes.ts).
 */
import { MAP_FILES, type MapConf } from "../../../libs/engine/generator/map/types.ts";
import { parseMapFiles } from "../../../libs/engine/generator/map/conf.ts";
import type { PlantFiles } from "../../../libs/engine/generator/map/plants.ts";
import { harvestPlaces, type HarvestPlaces, sheetLabels, worldsOf } from "../../../libs/engine/game/harvestBiomes.ts";
import { mergePhases, type PhaseFiles } from "../../../libs/engine/game/phases.ts";
import type { HarvestRule, Rules } from "../../../libs/engine/game/types.ts";
import type { Places } from "./model/biomes.ts";

async function read<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

/** `maps`: the file texts of each map config. */
export function placesOf(files: PhaseFiles, maps: Record<string, Partial<Record<typeof MAP_FILES[number], string>>>, plants: PlantFiles): Places {
  const rules = mergePhases(files).value as unknown as Rules;
  const confs: Record<string, MapConf> = Object.fromEntries(Object.entries(maps).map(([name, texts]) => [name, parseMapFiles(texts).conf]));
  const worlds = worldsOf(rules, confs), labels = sheetLabels(plants), known = new Map<HarvestRule, HarvestPlaces>();
  return {
    worlds,
    rule: (sheet, label) => rules.harvest.find((h) => h.sheet === sheet && h.label === label),
    of: (rule) => known.get(rule) ?? known.set(rule, harvestPlaces(rules, rule, worlds, labels)).get(rule)!,
  };
}

export async function loadPlaces(files: PhaseFiles): Promise<Places> {
  const [maps, plants] = await Promise.all([
    read<{ configs: Parameters<typeof placesOf>[1] }>("/generator-map/api/state"),
    read<PlantFiles>("/asset-voxel-env/api/state"),
  ]);
  return placesOf(files, maps.configs, plants);
}
