/// <reference lib="dom" />
/** Plans what the mayor does next, off the page. */
import { choose } from "@iso-engine/game/cityMayor/plan/decide.ts";
import type { PlanAsk } from "@iso-engine/game/cityMayor/plan/ground.ts";
import type { Skipped } from "@iso-engine/game/cityMayor/types.ts";

self.onmessage = ({ data }: MessageEvent<{ n: number; ask: PlanAsk; skipped: Skipped[] }>) => {
  try {
    self.postMessage({ n: data.n, sections: choose(data.ask, data.skipped) });
  } catch (e) {
    console.warn("City not planned:", e);
    self.postMessage({ n: data.n, sections: null });
  }
};
