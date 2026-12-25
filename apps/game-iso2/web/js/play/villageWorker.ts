/// <reference lib="dom" />
/** Grows the buildings of the villages off the page: some take a tenth of a second or more each. */
import { villageLayout } from "../../../../../libs/engine/generator/building/villageLayout.ts";
import { normalizeConfig } from "../../../../../libs/engine/generator/building/config/normalize.ts";
import type { BuildingConfig } from "../../../../../libs/engine/generator/building/types.ts";
import type { VillageBuilding } from "../../../../../libs/engine/game/worldTypes.ts";

const configs: Promise<Map<string, BuildingConfig>> = fetch("/building-config/api/buildings", { cache: "no-store" })
  .then((r) => r.ok ? r.json() : Promise.reject(new Error(`status ${r.status}`)))
  .then((list: BuildingConfig[]) => new Map(list.map((c) => [c.id, c])));

self.onmessage = async ({ data }: MessageEvent<{ id: string; specs: VillageBuilding[] }>) => {
  try {
    const all = await configs;
    const layouts = data.specs.map((spec) => {
      const cfg = all.get(spec.config);
      if (!cfg) console.warn(`Village ${data.id}: no building config "${spec.config}"`);
      return cfg ? villageLayout(normalizeConfig(structuredClone(cfg)), spec) : [];
    });
    self.postMessage({ id: data.id, layouts });
  } catch (e) {
    console.warn("Village buildings not made:", e);
  }
};
