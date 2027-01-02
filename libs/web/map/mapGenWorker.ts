/// <reference lib="webworker" />
/**
 * Body of the map generation worker of mapGenPool.ts. An app's `web/worker.ts`
 * imports it (bundled on request like main.ts).
 * Keeps the compiled config and the noise of the last blocks: edits after the
 * noise step are fast.
 *   in:  { id, confId, conf?: MapConf, req: MapRegionRequest }  (conf only when confId changes)
 *   out: { id, region: MapRegion } (buffers transferred) | { id, error }
 */
import { type CompiledMap, compileMap } from "@iso-engine/generator/map/terrain/compile.ts";
import {
  generateRegion,
  newNoiseCache,
  regionBuffers,
} from "@iso-engine/generator/map/generate.ts";
import type {
  MapConf,
  MapRegionRequest,
} from "@iso-engine/generator/map/types.ts";

const cache = newNoiseCache(24);
let compiled: { id: number; cm: CompiledMap } | null = null;

self.onmessage = (
  ev: MessageEvent<
    { id: number; confId: number; conf?: MapConf; req: MapRegionRequest }
  >,
) => {
  const { id, confId, conf, req } = ev.data;
  try {
    if (conf && compiled?.id !== confId) {
      compiled = { id: confId, cm: compileMap(conf) };
    }
    if (!compiled || compiled.id !== confId) {
      throw new Error("no config sent for this block");
    }
    const region = generateRegion(compiled.cm.conf, req, cache, compiled.cm);
    postMessage({ id, region }, { transfer: regionBuffers(region) });
  } catch (e) {
    postMessage({ id, error: (e as Error).stack ?? String(e) });
  }
};
