/**
 * One simulation: map config + preview square + city config + start ->
 * every step of the city and its stats. The terrain comes from the Map
 * Generator's engine, like the game's tiles. Pure (no DOM): runs in the web
 * worker and in the tests.
 */
import { type CityConf, cityParamOf } from "../../../../../iso-engine/map/generator/city/cityConf.ts";
import { type CityNodeInfo, type CityStep, SimCity } from "./city.ts";
import type { MapConf } from "../../map/types.ts";
import { mapTerrain, type Terrain, type TerrainParams, terrainSeed } from "./terrain.ts";
import { SimWorld } from "./world.ts";

export interface SimInput {
  conf: CityConf;
  /** The map config named by terrain.map (iso-config/generator-map/). */
  map: MapConf;
  terrain: TerrainParams;
  /** Start tile; null = the free tile nearest the map centre. */
  start: { x: number; y: number } | null;
}

export interface SimStats {
  ms: number;
  roads: number;
  crossings: number;
  connects: number;
  buildings: number;
  /** Road steps where no node could grow. */
  idleRoadSteps: number;
  /** Building steps where no place was found. */
  idleBuildSteps: number;
  /** Buildings whose path could not be drawn. */
  buildingsWithoutPath: number;
  nodes: number;
  /** Tiles painted by a road or path. */
  roadTiles: number;
  /** Tiles covered by buildings. */
  buildTiles: number;
  /** Bounding box of the city, in tiles. */
  extent: [number, number];
}

export interface SimResult {
  input: SimInput;
  start: { x: number; y: number };
  terrain: Terrain;
  steps: CityStep[];
  nodes: CityNodeInfo[];
  center: [number, number];
  stats: SimStats;
}

/** The free (not blocked) tile nearest to (x, y), by growing squares. */
export function nearestFree(t: Terrain, x: number, y: number): { x: number; y: number } {
  for (let r = 0; r < t.size; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= t.size || yy >= t.size) continue;
        if (!t.block[yy * t.size + xx]) return { x: xx, y: yy };
      }
    }
  }
  return { x, y };
}

export function runSimulation(input: SimInput): SimResult {
  return runOnTerrain(input, mapTerrain(input.map, input.terrain), terrainSeed(input.terrain));
}

/** The city on a given terrain (the tests use makeTestTerrain). */
export function runOnTerrain(input: SimInput, terrain: Terrain, seed: number): SimResult {
  const t0 = performance.now();
  const half = Math.floor(terrain.size / 2);
  const want = input.start ?? { x: half, y: half };
  const start = nearestFree(
    terrain,
    Math.max(0, Math.min(terrain.size - 1, want.x)),
    Math.max(0, Math.min(terrain.size - 1, want.y)),
  );
  const world = new SimWorld(terrain);
  const city = new SimCity(world, start.x, start.y, cityParamOf(input.conf), input.terrain.buildSize, seed);
  const run = city.run();
  const ms = performance.now() - t0;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of run.nodes) {
    minX = Math.min(minX, n.x), maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y), maxY = Math.max(maxY, n.y);
  }
  let roadTiles = 0, buildTiles = 0;
  for (let i = 0; i < world.color.length; i++) {
    if (world.color[i] !== -1) roadTiles++;
    if (world.build[i]) buildTiles++;
  }
  const count = (fn: (s: CityStep) => boolean) => run.steps.filter(fn).length;
  const stats: SimStats = {
    ms,
    roads: count((s) => s.kind === "road" && s.section === "mainRoad"),
    crossings: count((s) => s.kind === "road" && s.section === "crossingRoad"),
    connects: count((s) => s.kind === "connect"),
    buildings: count((s) => s.kind === "building"),
    idleRoadSteps: count((s) => s.kind === "none" && s.section !== "mainBuilding"),
    idleBuildSteps: count((s) => s.kind === "none" && s.section === "mainBuilding"),
    buildingsWithoutPath: count((s) => s.kind === "building" && !s.path),
    nodes: run.nodes.length,
    roadTiles,
    buildTiles,
    extent: run.nodes.length ? [maxX - minX + 1, maxY - minY + 1] : [0, 0],
  };
  return { input, start, terrain, steps: run.steps, nodes: run.nodes, center: run.center, stats };
}
