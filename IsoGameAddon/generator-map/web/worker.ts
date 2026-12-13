/// <reference lib="webworker" />
/**
 * Generates map regions off the main thread (bundled on request like main.ts).
 * Keeps the noise of the last run: edits after the noise step are fast.
 *   in:  { id, conf: MapConf, req: MapRegionRequest }
 *   out: { id, region: MapRegion } (buffers transferred) | { id, error }
 */
import { generateRegion, newNoiseCache, regionBuffers } from "../../lib/engine/generator/map/generate.ts";
import type { MapConf, MapRegionRequest } from "../../lib/engine/generator/map/types.ts";

const cache = newNoiseCache();

self.onmessage = (ev: MessageEvent<{ id: number; conf: MapConf; req: MapRegionRequest }>) => {
  const { id, conf, req } = ev.data;
  try {
    const region = generateRegion(conf, req, cache);
    postMessage({ id, region }, { transfer: regionBuffers(region) });
  } catch (e) {
    postMessage({ id, error: (e as Error).stack ?? String(e) });
  }
};
