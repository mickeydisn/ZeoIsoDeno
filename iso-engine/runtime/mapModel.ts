/**
 * Assembly of the map runtime model.
 * Map-specific classes stay in map/; world and building dependencies are wired here.
 */
import { MapStore } from "@engine/map/store.ts";
import { GeneratorSource } from "@engine/map/source.ts";
import { GameTile } from "@iso-game/map/gameTile.ts";
import { TilesActions } from "@iso-game/map/action/tilesActions.ts";
import type { Chunk } from "@engine/map/chunk.ts";
import type { World } from "@iso-game/world/world.ts";
import type { BuildingActions } from "@iso-game/generators/building/buildingActions.ts";

export type MapModel = {
  world: World;
  map: MapStore;
  actions: TilesActions;
  buildActions: BuildingActions;
};

export type ChunkSaver = { markChunkDirty(chunk: Chunk): void };

export type MapModelSetup = (context: {
  map: MapStore;
  actions: TilesActions;
}) => { world: World; buildActions: BuildingActions };

export function createMapModel(
  saver: ChunkSaver,
  setup?: MapModelSetup,
): MapModel {
  const map = new MapStore(new GeneratorSource(), {
    tileFactory: (m, x, y, cx, cy, cell) => new GameTile(m, x, y, cx, cy, cell),
  });
  const actions = new TilesActions(map, saver);
  if (!setup) throw new Error("createMapModel requires setup dependencies");
  const { world, buildActions } = setup({ map, actions });
  return { world, map, actions, buildActions };
}
