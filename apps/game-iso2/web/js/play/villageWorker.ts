/// <reference lib="dom" />
/** Grows the outposts, or the buildings of the villages, off the page: some take a tenth of a second or more each. */
import { outpostParts } from "../../../../../libs/engine/generator/voxelBuilding/outpostSprite.ts";
import { villageLayout } from "../../../../../libs/engine/generator/building/villageLayout.ts";
import { normalizeConfig } from "../../../../../libs/engine/generator/building/config/normalize.ts";
import type { BuildingConfig } from "../../../../../libs/engine/generator/building/types.ts";
import type { VillageBuilding } from "../../../../../libs/engine/game/worldTypes.ts";

const configs: Promise<Map<string, BuildingConfig>> = fetch("/building-config/api/buildings", { cache: "no-store" })
  .then((r) => r.ok ? r.json() : Promise.reject(new Error(`status ${r.status}`)))
  .then((list: BuildingConfig[]) => new Map(list.map((c) => [c.id, c])));

self.onmessage = async ({ data }: MessageEvent<{ id: string; specs: VillageBuilding[] }>) => {
  try {
    let parts = outpostParts(data.id, data.specs);
    if (!parts) {
      const all = await configs;
      parts = data.specs.map((spec) => {
        const cfg = all.get(spec.config);
        if (!cfg) console.warn(`Village ${data.id}: no building config "${spec.config}"`);
        return { spec, layout: cfg ? villageLayout(normalizeConfig(structuredClone(cfg)), spec) : [] };
      });
    }
    self.postMessage({ id: data.id, parts });
  } catch (e) {
    console.warn("Village buildings not made:", e);
  }
};
