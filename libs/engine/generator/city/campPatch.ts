/**
 * What the camp of a new game changes on the land round tile (0, 0): flattened tiles and items taken
 * away, as a list by tile. The 3D game does it inside its city worker (iso-game/3d/city.ts); this is
 * the same camp for a land held in memory. No hut is grown here. Pure.
 */
import { MapStore } from "../../map/store.ts";
import { MapActions } from "../../map/actions/mapActions.ts";
import { BoundedSource } from "../../map/source.ts";
import { noSync } from "../../map/sync.ts";
import type { Tile } from "../../map/tile.ts";
import { GeneratorSource } from "../map/source.ts";
import type { MapConf } from "../map/types.ts";
import { layCamp } from "./camp.ts";
import type { CampConf } from "./conf.ts";
import { MapCityWorld } from "./mapWorld.ts";
import { nearestFree, regionArrays } from "./sim/run.ts";

/** Side of the centre area, in tiles (centred on tile 0). */
export const CENTRE = 192;

export interface PatchedTile {
  lvl: number;
  rgb: [number, number, number];
}

/** The tiles the camp changes, by "x,y": their item is gone too. */
export function campPatch(conf: MapConf, camp: CampConf): Map<string, PatchedTile> {
  const x0 = -CENTRE / 2, y0 = -CENTRE / 2, size = CENTRE;
  const source = new GeneratorSource();
  source.setConf(conf);
  const store = new MapStore(new BoundedSource(source, x0, y0, size), { sync: noSync });
  const changed = new Set<Tile>();
  store.onChange((t) => changed.add(t));
  const half = Math.floor(size / 2), land = regionArrays(store, x0, y0, size, conf.world.waterLvl);
  const start = nearestFree(land, half, half);
  const water = land.block;
  const wet = (tx: number, ty: number) => {
    const dx = tx - x0, dy = ty - y0;
    return dx < 0 || dy < 0 || dx >= size || dy >= size || !!water[dy * size + dx];
  };
  const world = new MapCityWorld(store, new MapActions(store), () => 0, { x: x0, y: y0, size });
  layCamp(world, x0 + start.x, y0 + start.y, camp, campSeed(conf, x0, y0), wet, () => 0, []);
  const out = new Map<string, PatchedTile>();
  for (const t of changed) {
    if (world.index(t) >= 0) out.set(`${t.x},${t.y}`, { lvl: t.lvl, rgb: [t.color[0], t.color[1], t.color[2]] });
  }
  return out;
}

/** The seed of the camp and city of a region whose corner is (x0, y0). */
export function campSeed(conf: MapConf, x0: number, y0: number): number {
  return (Math.imul(x0 | 0, 73856093) ^ Math.imul(y0 | 0, 19349663) ^ hash(conf.world.seed)) >>> 0;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
