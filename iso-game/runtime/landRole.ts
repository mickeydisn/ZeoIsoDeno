/**
 * The second worker of the scene: it makes the land (generator, then the saved tiles of the world, read only) and gives
 * it packed, square by square. Same file as the scene's worker, started with `&role=land`.
 */
import { MapStore } from "@iso-engine/map/store.ts";
import { noSync } from "@iso-engine/map/sync.ts";
import { GeneratorSource } from "@iso-engine/generator/map/source.ts";
import { GameTile } from "@iso-game/map/gameTile.ts";
import { loadMapConf } from "@iso-game/map/persistence/mapConf.ts";
import { createMapDB } from "@iso-game/map/persistence/db/mapWebDatabase.ts";
import { MapWebPersistence } from "@iso-game/map/persistence/map/mapWebPersistence.ts";
import { webSync } from "@iso-game/map/persistence/map/webSync.ts";
import { isWaterTile } from "@iso-engine/world/view.ts";
import { landKind } from "@iso-engine/asset/isoLife/land/landKinds.ts";
import { LAND_SIDE, type LandSquare } from "@iso-game/render/scene/ground/land.ts";
import { gameLandRole } from "./gameLandRole.ts";

type RawItem = { key?: string | string[]; off?: { x: number; y: number }; lvl?: number };
type Answer = { square: LandSquare } | { failed: string };
/** Px at zoom 1 of one level of an item (render/utils/drawAsset.ts: three levels of the land). */
const ITEM_LEVEL_PX = 39;

/** Reads the tiles of a square into plain arrays. */
export function packSquare(map: MapStore, cx: number, cy: number): LandSquare {
  const n = LAND_SIDE * LAND_SIDE, x0 = cx * LAND_SIDE, y0 = cy * LAND_SIDE;
  const s: LandSquare = { cx, cy, levels: new Float32Array(n), colors: new Uint32Array(n), kinds: new Uint8Array(n), things: [], low: Infinity, high: -Infinity };
  for (let i = 0, k = 0; i < LAND_SIDE; i++) {
    for (let j = 0; j < LAND_SIDE; j++, k++) {
      const tile = map.getTile(x0 + i, y0 + j), [r, g, b] = tile.color, z = s.levels[k] = tile.lvl;
      s.kinds[k] = landKind(tile.rawBiome.name, isWaterTile(tile));
      s.colors[k] = r << 16 | g << 8 | b;
      s.low = Math.min(s.low, z);
      s.high = Math.max(s.high, z);
      for (const item of tile.items as RawItem[]) {
        const key = Array.isArray(item.key) ? item.key[0] : item.key;
        if (key) s.things.push({ key, x: x0 + i + (item.off?.x ?? 0), y: y0 + j + (item.off?.y ?? 0), z, up: (item.lvl ?? 0) * ITEM_LEVEL_PX });
      }
    }
  }
  return s;
}

const params = () => new URLSearchParams(self.location.search);
export const isLandRole = (): boolean => params().get("role") === "land";

/** Runs in the second worker: answers each [cx, cy], in order. */
export function landRole(): void {
  if (params().has("game")) return gameLandRole();
  const scope = self as unknown as { postMessage(m: Answer, transfer?: Transferable[]): void };
  const world = params().get("world") ?? "", source = new GeneratorSource(), todo: [number, number][] = [];
  const map = new MapStore(source, {
    // read only: this worker never changes a tile
    sync: world ? webSync(new MapWebPersistence(createMapDB(world))) : noSync,
    tileFactory: (s, x, y, cx, cy, cell) => new GameTile(s, x, y, cx, cy, cell),
  });
  const ready = loadMapConf(self.location.origin, world ? undefined : params().get("map") ?? undefined)
    .then((conf) => source.setConf(conf));

  const next = async () => {
    await ready;
    for (let at = todo[0]; at; at = todo[0]) {
      const [mx, my] = map.chunkPoint(at[0] * LAND_SIDE, at[1] * LAND_SIDE), chunk = map.getChunk(mx, my);
      // its saved tiles are still being read
      while (!chunk.isLoaded) await new Promise((r) => setTimeout(r, 15));
      const square = packSquare(map, at[0], at[1]);
      scope.postMessage({ square }, [square.levels.buffer, square.colors.buffer, square.kinds.buffer]);
      todo.shift();
    }
  };
  let running = false;
  self.onmessage = (e: MessageEvent<[number, number]>) => {
    todo.push(e.data);
    if (running) return;
    running = true;
    next().catch((error) => scope.postMessage({ failed: String(error) })).finally(() => running = false);
  };
}

/** Starts the second worker; the returned function asks it for a square. */
export function askLandFrom(mapName: string | undefined, receive: (s: LandSquare) => void, failed: (message: string) => void): (cx: number, cy: number) => void {
  const url = new URL(self.location.href);
  url.searchParams.set("role", "land");
  if (mapName) url.searchParams.set("map", mapName);
  const worker = new Worker(url, { type: "module" });
  worker.onmessage = (e: MessageEvent<Answer>) => "square" in e.data ? receive(e.data.square) : failed(e.data.failed);
  worker.onerror = (e) => failed(`land: ${e.message}`);
  return (cx, cy) => worker.postMessage([cx, cy]);
}
