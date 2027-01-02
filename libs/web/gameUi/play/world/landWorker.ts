/// <reference lib="webworker" />
/** Draws the small map of a land in its own thread. A page serves it through an entry of its own. */
import { drawLand, type DrawnLand, type LandAsked } from "@iso-engine/generator/map/lands/landPicture.ts";
import type { MapConf } from "@iso-engine/generator/map/types.ts";

export interface LandIn {
  id: number;
  base: MapConf;
  wanted: LandAsked;
}
export type LandOut = DrawnLand & { id: number };

self.onmessage = (e: MessageEvent<LandIn>) => {
  const { id, base, wanted } = e.data;
  const land = drawLand(base, wanted, Math.random);
  postMessage({ id, ...land } satisfies LandOut, { transfer: [land.pixels.buffer] });
};
