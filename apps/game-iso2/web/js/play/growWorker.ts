/// <reference lib="dom" />
/** Grows a building off the page: the generator takes a moment. */
import { normalizeConfig } from "../../../../../libs/engine/generator/building/config/normalize.ts";
import { grow } from "../../../../../libs/engine/generator/building/grow/grow.ts";
import type { BuildingConfig } from "../../../../../libs/engine/generator/building/types.ts";
import type { GrowAsk } from "../../../../../libs/engine/game/growTypes.ts";

self.onmessage = async ({ data }: MessageEvent<{ n: number; ask: GrowAsk }>) => {
  try {
    const r = await fetch("/building-config/api/buildings", { cache: "no-store" });
    if (!r.ok) throw new Error(`status ${r.status}`);
    const cfg = (await r.json() as BuildingConfig[]).find((c) => c.id === data.ask.config);
    self.postMessage({ n: data.n, answer: cfg ? grow(normalizeConfig(cfg), data.ask) : { ok: false, why: "config" } });
  } catch (e) {
    // not answered: the order is kept, and asked again when the game is read again
    console.warn("Building not grown:", e);
  }
};
