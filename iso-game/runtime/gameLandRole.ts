/**
 * The second worker of the scene when a game is played: the land comes from `GameLand`, the same the page asks its
 * questions to, so what is drawn is what the rules see. Nothing saved is read: what the game changes comes as `land`
 * messages. `make` may be asked again (another land): the squares of the old one, still on their way, are let go.
 */
import { CHUNK_SIZE } from "@iso-engine/core/const.ts";
import { GameLand } from "@iso-engine/generator/map/land.ts";
import { isSnowy, plantPicture } from "@iso-engine/asset/isoLife/trees.ts";
import { type OutpostCell, outpostCell } from "@iso-engine/generator/voxelBuilding/outpostSprite.ts";
import type { GameLandWanted } from "@iso-game/protocol/sceneMessages.ts";
import { landKind } from "@iso-engine/asset/isoLife/landKinds.ts";
import { LAND_SIDE, type LandSquare } from "@iso-game/render/scene/land.ts";

type Asked = { turn: number; make: GameLandWanted } | { turn: number; at: [number, number] } | { outpost: string };
type Answer = { turn: number; square: LandSquare } | { outpost: string; made: OutpostCell | null } | { failed: string };

/** Snow is where the map is white: a pale biome is grass. */
const kindAt = (biome: string, wet: boolean, rgb: number[]): number => wet || !isSnowy(rgb) ? landKind(biome, wet, true) : landKind("Glacier", false);

/** A dry red world (the moon after the launch): its meadows are written red in its biomes, they are drawn as earth. */
export function redLand(land: Pick<GameLand, "conf">): boolean {
  const [r, g] = (land.conf.biomes.biomes.find((b) => b.name === "Alpage")?.rgb ?? []).map((x) => parseFloat(String(x)));
  return r > g + 30;
}

/** Reads the tiles of a square into plain arrays. */
export function packGameSquare(land: GameLand, cx: number, cy: number): LandSquare {
  const n = LAND_SIDE * LAND_SIDE, x0 = cx * LAND_SIDE, y0 = cy * LAND_SIDE;
  const s: LandSquare = { cx, cy, levels: new Float32Array(n), colors: new Uint32Array(n), kinds: new Uint8Array(n), things: [], low: Infinity, high: -Infinity };
  const red = redLand(land);
  const names = land.conf.biomes.biomes.map((b) => b.name);
  const biome = (x: number, y: number): string => {
    const cx = Math.floor(x / CHUNK_SIZE), cy = Math.floor(y / CHUNK_SIZE);
    return names[land.chunk(cx, cy).biome[(y - cy * CHUNK_SIZE) * CHUNK_SIZE + x - cx * CHUNK_SIZE]];
  };
  for (let i = 0, k = 0; i < LAND_SIDE; i++) {
    for (let j = 0; j < LAND_SIDE; j++, k++) {
      const x = x0 + i, y = y0 + j, [r, g, b] = land.colorAt(x, y), z = s.levels[k] = land.lvlAt(x, y), plant = land.plantAt(x, y, true);
      s.kinds[k] = kindAt(red ? "Savane" : biome(x, y), land.wetTile(x, y), [r, g, b]);
      s.colors[k] = r << 16 | g << 8 | b;
      s.low = Math.min(s.low, z);
      s.high = Math.max(s.high, z);
      if (plant) s.things.push({ key: plantPicture(plant.label, x, y, [r, g, b]), x, y, z, up: 0 });
    }
  }
  return s;
}

/** Chunks this worker keeps, the latest read: its land is only read to make squares. */
const KEPT = 64;

/** Runs in the second worker (`&role=land&game`): one square at a time, so another land is heard at once. */
export function gameLandRole(): void {
  const scope = self as unknown as { postMessage(m: Answer, transfer?: Transferable[]): void };
  let land: GameLand | null = null, turn = 0, todo: [number, number][] = [], running = false;
  const outposts: string[] = [];
  const step = (): void => {
    const at = todo.shift();
    if ((!at || !land) && !outposts.length) return void (running = false);
    try {
      // the land first
      if (!at || !land) {
        const outpost = outposts.shift()!, made = outpostCell(outpost);
        scope.postMessage({ outpost, made }, made ? [made.raster.data.buffer as ArrayBuffer] : []);
        return void setTimeout(step);
      }
      const square = packGameSquare(land, at[0], at[1]);
      scope.postMessage({ turn, square }, [square.levels.buffer, square.colors.buffer, square.kinds.buffer]);
      land.trim(KEPT, 0);
    } catch (e) {
      scope.postMessage({ failed: String(e) });
    }
    setTimeout(step);
  };
  self.onmessage = ({ data }: MessageEvent<Asked>) => {
    if ("outpost" in data) {
      outposts.push(data.outpost);
      if (!running) running = true, setTimeout(step);
    } else if ("make" in data) {
      turn = data.turn;
      todo = [];
      land = new GameLand(data.make.conf, data.make.files, { town: data.make.town, mountains: 5 });
    } else if (data.turn === turn) {
      todo.push(data.at);
      if (!running) running = true, setTimeout(step);
    }
  };
}

export interface GameLandAsk {
  /** This land from now on. */
  make(wanted: GameLandWanted): void;
  square(cx: number, cy: number): void;
  /** The picture of a tile of an outpost, by its whole name. */
  outpost(name: string): void;
}

/** Starts the second worker. */
export function askGameLand(receive: (s: LandSquare) => void, failed: (message: string) => void, drawn: (name: string, made: OutpostCell | null) => void): GameLandAsk {
  const url = new URL(self.location.href);
  url.searchParams.set("role", "land");
  url.searchParams.set("game", "1");
  const worker = new Worker(url, { type: "module" });
  let turn = 0;
  worker.onmessage = ({ data }: MessageEvent<Answer>) => {
    if ("failed" in data) failed(data.failed);
    else if ("outpost" in data) drawn(data.outpost, data.made);
    else if (data.turn === turn) receive(data.square);
  };
  worker.onerror = (e) => failed(`land: ${e.message}`);
  return {
    make: (make) => worker.postMessage({ turn: ++turn, make } satisfies Asked),
    outpost: (outpost) => worker.postMessage({ outpost } satisfies Asked),
    square: (cx, cy) => worker.postMessage({ turn, at: [cx, cy] } satisfies Asked),
  };
}
