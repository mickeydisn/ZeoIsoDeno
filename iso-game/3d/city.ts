/**
 * A city in the middle of a region, by the engine's city generator
 * (`@iso-engine/generator/city`): roads and buildings on the shared map, then
 * written back into the region's levels, colours and items. Only for step 1
 * (one sample = one tile), where the region and the map have the same tiles.
 * Pure (no DOM): runs in the worker.
 */
import { type CityConf, cityParamOf, defaultCityConf } from "@iso-engine/generator/city/conf.ts";
import { SimCity } from "@iso-engine/generator/city/sim/city.ts";
import { MapCityWorld, previewBuildings } from "@iso-engine/generator/city/mapWorld.ts";
import { nearestFree, regionArrays } from "@iso-engine/generator/city/sim/run.ts";
import type { MapConf, MapRegion } from "@iso-engine/generator/map/types.ts";
import { MapStore } from "@iso-engine/map/store.ts";
import { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import { BoundedSource } from "@iso-engine/map/source.ts";
import { GeneratorSource } from "@iso-engine/generator/map/source.ts";
import { noSync } from "@iso-engine/map/sync.ts";
import type { Tile } from "@iso-engine/map/tile.ts";
import { layCamp } from "./camp.ts";
import { type BuildingPick, type PlacedBuilding, realBuildings } from "./buildings.ts";

/** Tiles covered by one building (the City editor's default). */
const BUILD_SIZE = 14;
/** Time given to growing real buildings (ms); past it the rest are preview blocks. */
const REAL_BUDGET = 4000;

export interface CityInfo {
  /** Building number + 1 of each sample, 0 = none. */
  building: Uint16Array;
  roads: number;
  buildings: number;
  /** The real buildings (a look each); the others are preview blocks. */
  placed: PlacedBuilding[];
  ms: number;
}

/**
 * Grows a city from the free tile nearest the region's centre and changes `r` in place.
 * `picks`: the real buildings it may build (none: preview blocks only). `town`:
 * a city of the City Config Editor; it builds only real buildings, no blocks.
 */
export function addCity(conf: MapConf, r: MapRegion, picks: BuildingPick[] = [], town: CityConf | null = null): CityInfo {
  const t0 = performance.now();
  const { x: x0, y: y0, size } = r;
  const source = new GeneratorSource();
  source.setConf(conf);
  const store = new MapStore(new BoundedSource(source, x0, y0, size), { sync: noSync });
  const changed = new Set<Tile>();
  store.onChange((t) => changed.add(t));

  const half = Math.floor(size / 2);
  const start = nearestFree(regionArrays(store, x0, y0, size, conf.world.waterLvl), half, half);
  const seed = (Math.imul(x0 | 0, 73856093) ^ Math.imul(y0 | 0, 19349663) ^ hash(conf.world.seed)) >>> 0;
  const placed: PlacedBuilding[] = [];
  let turn: number | undefined;
  const maker = realBuildings(picks, {
    turn: () => turn,
    seed,
    waterLvl: conf.world.waterLvl,
    budgetMs: REAL_BUDGET,
    fallback: town ? () => 0 : previewBuildings(BUILD_SIZE, seed),
    placed,
  });
  const world = new MapCityWorld(store, new MapActions(store), maker, { x: x0, y: y0, size });
  if (town?.camp) {
    const water = regionArrays(store, x0, y0, size, conf.world.waterLvl).block;
    const wet = (tx: number, ty: number) => {
      const dx = tx - x0, dy = ty - y0;
      return dx < 0 || dy < 0 || dx >= size || dy >= size || !!water[dy * size + dx];
    };
    const camp = layCamp(world, x0 + start.x, y0 + start.y, town.camp, seed, wet, (bx, by, id, t) => {
      turn = t;
      return maker(world, bx, by, id, "");
    }, placed);
    return finish(camp.roads, camp.buildings, []);
  }
  const run = new SimCity(world, x0 + start.x, y0 + start.y, cityParamOf(town ?? defaultCityConf())).run();

  return finish(
    run.steps.filter((s) => s.kind === "road" || s.kind === "connect").length,
    run.steps.filter((s) => s.kind === "building").length,
    run.steps.map((s) => s.journal.build),
  );

  /** Writes what changed back into the region. */
  function finish(roads: number, buildings: number, marks: number[][]): CityInfo {
    const building = new Uint16Array(size * size);
    for (const m of marks) for (let i = 0; i < m.length; i += 2) building[m[i]] = m[i + 1];
    for (const t of changed) {
      const i = world.index(t);
      if (i < 0) continue;
      r.fields.lvl[i] = t.lvl;
      r.rgb.set([t.color[0], t.color[1], t.color[2]], i * 3);
      r.item[i] = -1;
    }
    for (let i = 0; i < building.length; i++) if (building[i]) r.item[i] = -1;
    return {
      building,
      roads,
      buildings,
      placed,
      ms: performance.now() - t0,
    };
  }
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
