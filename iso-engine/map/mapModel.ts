/**
 * What the map model works with: the world, the map, the tile actions and the
 * building actions. Generators and entities get it from their caller (no
 * `getInstance()`); `createMapModel()` builds one with `new`, once per game
 * (the game worker, via runtime/services.ts) or per test.
 */
import { World } from "../world/world.ts";
import { FactoryMap } from "./factory/factoryMap.ts";
import { MapGenerator } from "./factory/mapGenerator.ts";
import { TilesActions } from "./action/tilesActions.ts";
import { WcBuildActions } from "../generators/building/wcBuildAction.ts";
import type { Chunk } from "./object/chunk.ts";

export type MapModel = {
  world: World;
  map: FactoryMap;
  actions: TilesActions;
  buildActions: WcBuildActions;
};

/** What a generator that draws tiles needs (it does not build buildings). */
export type TileModel = Pick<MapModel, "world" | "map" | "actions">;

/** The save queue, as far as the model knows it: it is told which chunks changed. */
export type ChunkSaver = { markChunkDirty(chunk: Chunk): void };

export function createMapModel(saver: ChunkSaver): MapModel {
  const world = new World();
  const map = new FactoryMap(new MapGenerator());
  const actions = new TilesActions(map, saver);
  const buildActions = new WcBuildActions({ world, map, actions });
  return { world, map, actions, buildActions };
}
