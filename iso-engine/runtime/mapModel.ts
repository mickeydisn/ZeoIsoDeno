/**
 * Assembly of the map runtime model.
 * Map-specific classes stay in map/; world and building dependencies are wired here.
 */
import { FactoryMap } from "@iso-game/map/factory/factoryMap.ts";
import { MapGenerator } from "@iso-game/map/factory/mapGenerator.ts";
import { TilesActions } from "@iso-game/map/action/tilesActions.ts";
import type { Chunk } from "@iso-game/map/object/chunk.ts";
import type { World } from "@iso-game/world/world.ts";
import type { BuildingActions } from "@iso-game/generators/building/buildingActions.ts";

export type MapModel = {
  world: World;
  map: FactoryMap;
  actions: TilesActions;
  buildActions: BuildingActions;
};

export type ChunkSaver = { markChunkDirty(chunk: Chunk): void };

export type MapModelSetup = (context: {
  map: FactoryMap;
  actions: TilesActions;
}) => { world: World; buildActions: BuildingActions };

export function createMapModel(
  saver: ChunkSaver,
  setup?: MapModelSetup,
): MapModel {
  const map = new FactoryMap(new MapGenerator());
  const actions = new TilesActions(map, saver);
  if (!setup) throw new Error("createMapModel requires setup dependencies");
  const { world, buildActions } = setup({ map, actions });
  return { world, map, actions, buildActions };
}
