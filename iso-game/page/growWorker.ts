/// <reference lib="dom" />
/** Grows a building off the page: the generator takes a moment. */
import { grow } from "@iso-engine/generator/building/grow/grow.ts";
import { keptConfigs } from "@iso-engine/generator/building/keptConfigs.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { GrowAsk } from "@iso-engine/game/growing/types.ts";

/** Read once: a wave asks several closes at a time. Only the growing ones are kept. */
const configs = keptConfigs(() => fetch("/building-config/api/buildings", { cache: "no-store" }).then((r) => r.ok ? r.json() as Promise<BuildingConfig[]> : Promise.reject(new Error(`status ${r.status}`))));

self.onmessage = async ({ data }: MessageEvent<{ n: number; ask: GrowAsk }>) => {
  try {
    const cfg = (await configs(data.ask.config)).get(data.ask.config);
    self.postMessage({ n: data.n, answer: cfg ? grow(cfg, data.ask) : { ok: false, why: "config" } });
  } catch (e) {
    // not answered: the order is kept, and asked again when the game is read again
    console.warn("Building not grown:", e);
  }
};
