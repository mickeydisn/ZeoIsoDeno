/// <reference lib="webworker" />
/**
 * Generates terrain off the page's thread. One `conf` message per new world
 * (the map is compiled once), then one `cells` message per square: a chunk,
 * the whole-world overview, or the centre area (with a city when asked, step 1 only).
 * Answers carry the `gen` they were made for, so the page can drop old ones.
 */
import { compileMap, type CompiledMap, generateRegion } from "@iso-engine/generator/map/generate.ts";
import type { MapConf, MapRegionRequest } from "@iso-engine/generator/map/types.ts";
import { addCity } from "./city.ts";
import { cellsBuffers, cellsOf } from "./cells.ts";

export type WorkerIn =
  | { type: "conf"; gen: number; conf: MapConf }
  | { type: "cells"; id: number; gen: number; req: MapRegionRequest; city?: boolean };

let conf: MapConf | null = null;
let compiled: CompiledMap | null = null;
let gen = -1;

self.onmessage = (ev: MessageEvent<WorkerIn>) => {
  const msg = ev.data;
  if (msg.type === "conf") {
    conf = msg.conf;
    compiled = compileMap(msg.conf);
    gen = msg.gen;
    return;
  }
  const { id, req } = msg;
  if (msg.gen !== gen || !conf || !compiled) {
    postMessage({ id, gen: msg.gen, stale: true });
    return;
  }
  try {
    const t0 = performance.now();
    const region = generateRegion(conf, req, undefined, compiled);
    const info = msg.city && req.step === 1 ? addCity(conf, region) : null;
    const cells = cellsOf(region, info?.building);
    const city = info ? { roads: info.roads, buildings: info.buildings, ms: info.ms } : null;
    postMessage({ id, gen, cells, city, ms: performance.now() - t0 }, { transfer: cellsBuffers(cells) });
  } catch (e) {
    postMessage({ id, gen, error: (e as Error).message });
  }
};
