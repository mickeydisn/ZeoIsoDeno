/// <reference lib="dom" />
/** Grows a building off the page: the generator takes a moment. */
import { normalizeConfig } from "../../../../../libs/engine/generator/building/config/normalize.ts";
import { grow } from "../../../../../libs/engine/generator/building/grow/grow.ts";
import type { BuildingConfig } from "../../../../../libs/engine/generator/building/types.ts";
import type { GrowAsk } from "../../../../../libs/engine/game/growTypes.ts";

/** Read once: a wave asks several closes at a time. */
let configs: Promise<BuildingConfig[]> | null = null;
const read = () => fetch("/building-config/api/buildings", { cache: "no-store" }).then((r) => r.ok ? r.json() as Promise<BuildingConfig[]> : Promise.reject(new Error(`status ${r.status}`)));

self.onmessage = async ({ data }: MessageEvent<{ n: number; ask: GrowAsk }>) => {
  try {
    const cfg = (await (configs ??= read())).find((c) => c.id === data.ask.config);
    self.postMessage({ n: data.n, answer: cfg ? grow(normalizeConfig(structuredClone(cfg)), data.ask) : { ok: false, why: "config" } });
  } catch (e) {
    configs = null;
    // not answered: the order is kept, and asked again when the game is read again
    console.warn("Building not grown:", e);
  }
};
