/**
 * One simulation: map config + preview square + city config + start ->
 * every step of the city and its stats. The city runs on the shared map
 * (`@iso-engine/map`, sync off) made from the Map Generator's engine, like
 * the game's tiles. Coordinates in the result are local to the preview square.
 * Pure (no DOM): runs in the web worker and in the tests.
 */
import { type CityConf, cityParamOf } from "../conf.ts";
import { type CityNodeInfo, type CityStep, SimCity } from "./city.ts";
import type { MapConf } from "../../map/types.ts";
import { type Terrain, type TerrainParams, terrainSeed } from "./terrain.ts";
import { MapCityWorld, previewBuildings } from "../mapWorld.ts";
import { MapStore } from "../../../map/store.ts";
import { MapActions } from "../../../map/actions/mapActions.ts";
import { BoundedSource } from "../../../map/source.ts";
import { GeneratorSource } from "../../../generator/map/source.ts";
import { noSync } from "../../../map/sync.ts";

export interface SimInput {
  conf: CityConf;
  /** The map config named by terrain.map (iso-config/generator-map/). */
  map: MapConf;
  terrain: TerrainParams;
  /** Start tile, local to the preview square; null = the free tile nearest its centre. */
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
export function nearestFree(
  t: Terrain,
  x: number,
  y: number,
): { x: number; y: number } {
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

/** The plain arrays of a square of the map (what the UI reads). `waterLvl`: tiles with `fLvl` under it are water. */
export function regionArrays(
  store: MapStore,
  x: number,
  y: number,
  size: number,
  waterLvl: number,
): Terrain {
  const n = size * size;
  const out: Terrain = {
    size,
    lvl: new Float32Array(n),
    block: new Uint8Array(n),
    water: new Uint8Array(n),
    rFlore: new Float32Array(n),
    rgb: new Uint8Array(n * 3),
  };
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = j * size + i, t = store.getTile(x + i, y + j);
      out.lvl[k] = t.lvl;
      out.block[k] = t.isBlock ? 1 : 0;
      out.water[k] = t.fLvl < waterLvl ? 1 : 0;
      out.rFlore[k] = t.rFlore;
      const c = t.color;
      out.rgb.set([c[0], c[1], c[2]], k * 3);
    }
  }
  return out;
}

export function runSimulation(input: SimInput): SimResult {
  const { x, y, size } = input.terrain;
  const source = new GeneratorSource();
  source.setConf(input.map);
  const store = new MapStore(new BoundedSource(source, x, y, size), {
    sync: noSync,
  });
  return runOnStore(
    input,
    store,
    input.map.world.waterLvl,
    terrainSeed(input.terrain),
  );
}

const shift = (
  p: [number, number],
  dx: number,
  dy: number,
): [number, number] => [p[0] - dx, p[1] - dy];

/**
 * The city on a given map: the square `input.terrain` (x, y, size, buildSize) of `store`
 * (the tests use a `TestSource` at 0, 0). `seed` shapes the preview buildings.
 */
export function runOnStore(
  input: SimInput,
  store: MapStore,
  waterLvl: number,
  seed: number,
): SimResult {
  const t0 = performance.now();
  const { x: x0, y: y0, size } = input.terrain;
  const terrain = regionArrays(store, x0, y0, size, waterLvl);
  const half = Math.floor(size / 2);
  const want = input.start ?? { x: half, y: half };
  const start = nearestFree(
    terrain,
    Math.max(0, Math.min(size - 1, want.x)),
    Math.max(0, Math.min(size - 1, want.y)),
  );
  const world = new MapCityWorld(
    store,
    new MapActions(store),
    previewBuildings(input.terrain.buildSize, seed),
    { x: x0, y: y0, size },
  );
  const city = new SimCity(
    world,
    x0 + start.x,
    y0 + start.y,
    cityParamOf(input.conf),
  );
  const run = city.run();
  const ms = performance.now() - t0;
  // Back to local coordinates.
  for (const n of run.nodes) (n.x -= x0), (n.y -= y0);
  for (const s of run.steps) {
    // A "none" step has no ends ([-1, -1]); world tiles can be negative, so test the kind, not the sign.
    if (s.kind !== "none") {
      s.from = shift(s.from, x0, y0);
      s.to = shift(s.to, x0, y0);
    }
    if (s.path) {
      for (let i = 0; i < s.path.length; i += 2) {
        (s.path[i] -= x0), (s.path[i + 1] -= y0);
      }
    }
  }
  run.center = shift(run.center, x0, y0);

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of run.nodes) {
    minX = Math.min(minX, n.x), maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y), maxY = Math.max(maxY, n.y);
  }
  // The last frame of the replay: tiles a step painted, tiles a building covers.
  const color = new Map<number, number>(), build = new Set<number>();
  for (const s of run.steps) {
    for (let i = 0; i < s.journal.color.length; i += 2) {
      color.set(s.journal.color[i], s.journal.color[i + 1]);
    }
    for (let i = 0; i < s.journal.build.length; i += 2) {
      build.add(s.journal.build[i]);
    }
  }
  const roadTiles = color.size, buildTiles = build.size;
  const count = (fn: (s: CityStep) => boolean) => run.steps.filter(fn).length;
  const stats: SimStats = {
    ms,
    roads: count((s) => s.kind === "road" && s.section === "mainRoad"),
    crossings: count((s) => s.kind === "road" && s.section === "crossingRoad"),
    connects: count((s) => s.kind === "connect"),
    buildings: count((s) => s.kind === "building"),
    idleRoadSteps: count((s) =>
      s.kind === "none" && s.section !== "mainBuilding"
    ),
    idleBuildSteps: count((s) =>
      s.kind === "none" && s.section === "mainBuilding"
    ),
    buildingsWithoutPath: count((s) => s.kind === "building" && !s.path),
    nodes: run.nodes.length,
    roadTiles,
    buildTiles,
    extent: run.nodes.length ? [maxX - minX + 1, maxY - minY + 1] : [0, 0],
  };
  return {
    input,
    start,
    terrain,
    steps: run.steps,
    nodes: run.nodes,
    center: run.center,
    stats,
  };
}
