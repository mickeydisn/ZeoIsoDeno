/// <reference lib="dom" />
/** Grows the outposts off the page: some take a quarter of a second or more each. */
import { outpostSizes } from "../../../../../../libs/engine/generator/voxelBuilding/places/outpostSprite.ts";
import type { OutpostSpec } from "../../../../../../libs/engine/game/types/world.ts";

self.onmessage = ({ data: { id, spec } }: MessageEvent<{ id: string; spec: OutpostSpec }>) => {
  try {
    self.postMessage({ id, sizes: outpostSizes(id, spec.seed) });
  } catch (e) {
    console.warn("Outpost not made:", e);
  }
};
