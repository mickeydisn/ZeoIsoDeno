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
import { type BuildingMesh, buildingMeshes, type BuildingPick, picksOf, type VoxelData } from "./buildings.ts";
import { cellsBuffers, cellsOf } from "./cells.ts";

export type WorkerIn =
  | { type: "conf"; gen: number; conf: MapConf; voxel?: VoxelData | null }
  | { type: "cells"; id: number; gen: number; req: MapRegionRequest; city?: boolean };

let conf: MapConf | null = null;
let compiled: CompiledMap | null = null;
/** The real buildings the city may build, and what draws them. */
let voxel: VoxelData | null = null;
let picks: BuildingPick[] = [];
let gen = -1;

self.onmessage = (ev: MessageEvent<WorkerIn>) => {
  const msg = ev.data;
  if (msg.type === "conf") {
    conf = msg.conf;
    compiled = compileMap(msg.conf);
    voxel = msg.voxel ?? null;
    picks = voxel ? picksOf(voxel) : [];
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
    const info = msg.city && req.step === 1 ? addCity(conf, region, picks, voxel?.town ?? null) : null;
    const cells = cellsOf(region, info?.building);
    let meshes: BuildingMesh[] = [];
    if (info && voxel) {
      const t1 = performance.now();
      const { x, y, size } = region;
      meshes = buildingMeshes(info.placed, voxel, (cx, cy) => region.fields.lvl[(cy - y) * size + (cx - x)]);
      info.ms += performance.now() - t1;
    }
    const city = info ? { roads: info.roads, buildings: info.buildings, real: info.placed.length, meshes, ms: info.ms } : null;
    const buffers = [...cellsBuffers(cells), ...meshes.flatMap((m) => [m.positions.buffer, m.normals.buffer, m.colors.buffer, m.fx.buffer, m.index.buffer])];
    postMessage({ id, gen, cells, city, ms: performance.now() - t0 }, { transfer: buffers });
  } catch (e) {
    postMessage({ id, gen, error: (e as Error).message });
  }
};
