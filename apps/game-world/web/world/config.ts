/** What the games read from the server to draw their worlds: rules, maps, plants, camp, sheets. */
import { fetchJson } from "../../../../libs/web/http.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import type { PlantFiles } from "@iso-engine/generator/map/plants/plants.ts";
import type { MapFiles } from "@iso-engine/generator/map/types.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import { ruleFiles, type RuleFiles } from "./links.ts";

export interface Config {
  rules: Rules;
  files: RuleFiles;
  plants: PlantFiles;
  maps: Record<string, Partial<MapFiles>>;
  towns: Record<string, string>;
  /** The building configs the villages are made of. */
  buildings: BuildingConfig[];
  /** The sheet of each asset label. */
  sheets: Map<string, string>;
}

const get = <T>(url: string) => fetchJson<T>(url, { cache: "no-store" });

export async function readConfig(): Promise<Config> {
  const [rules, plants, maps, towns, assets, buildings] = await Promise.all([
    get<{ game: string; rules: Record<string, string> }>("/game-rules/api/state"),
    get<PlantFiles>("/asset-voxel-env/api/state"),
    get<{ configs: Config["maps"] }>("/generator-map/api/state"),
    get<{ configs: Config["towns"] }>("/generator-city/api/state"),
    get<{ src: string; images: { label: string }[] }[]>(ASSET_CONFIG_URL).catch(() => []),
    get<BuildingConfig[]>("/building-config/api/buildings").catch(() => []),
  ]);
  return {
    rules: checkRules(JSON.parse(rules.game)).rules,
    files: ruleFiles(rules.rules),
    plants: { models: plants.models, sheets: plants.sheets },
    maps: maps.configs,
    towns: towns.configs,
    buildings,
    sheets: new Map(assets.flatMap((a) => a.images.map((i) => [i.label, a.src] as const))),
  };
}
