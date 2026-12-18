/// <reference lib="webworker" />
/** Generates one terrain region off the page's thread, with a city in its middle when asked (step 1 only). */
import { generateRegion, newNoiseCache, regionBuffers } from "@iso-engine/generator/map/generate.ts";
import type { MapConf, MapRegionRequest } from "@iso-engine/generator/map/types.ts";
import { addCity } from "./city.ts";

const cache = newNoiseCache(4);

self.onmessage = (ev: MessageEvent<{ id: number; conf: MapConf; req: MapRegionRequest; city: boolean }>) => {
  const { id, conf, req, city } = ev.data;
  try {
    const region = generateRegion(conf, req, cache);
    const info = city && req.step === 1 ? addCity(conf, region) : null;
    const transfer = regionBuffers(region);
    if (info) transfer.push(info.building.buffer as ArrayBuffer);
    postMessage({ id, region, city: info }, { transfer });
  } catch (e) {
    postMessage({ id, error: (e as Error).message });
  }
};
