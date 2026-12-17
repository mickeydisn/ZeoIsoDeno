// The game's services: what handlers, features, tools and render code use.
// Code gets them from `ctx.services` (or, in render code, from the draw
// context), never from `getInstance()` or a module global.
//
// The map model (`map/`, `entity/`) takes what it needs from its caller:
// `createMapModel()` builds the map, the world and the actions with `new`.
// Only the save queue, the persistence and the browser database are still
// singletons (they live in `map/persistence/`).
import type { World } from "@iso-game/world/world.ts";
import type { FactoryMap } from "@iso-game/map/factory/factoryMap.ts";
import type { MapGenerator } from "@iso-game/map/factory/mapGenerator.ts";
import type { TilesActions } from "@iso-game/map/action/tilesActions.ts";
import type { WcBuildActions } from "@iso-game/generators/building/wcBuildAction.ts";
import { createMapModel } from "@iso-game/map/mapModel.ts";
import { MapSyncManager } from "@iso-game/map/persistence/db/mapSyncManager.ts";
import { MapWebPersistence } from "@iso-game/map/persistence/map/mapWebPersistence.ts";
import {
  mapDB,
  type MapWebDatabase,
} from "@iso-game/map/persistence/db/mapWebDatabase.ts";
import { GameState } from "@iso-game/runtime/state/gameState.ts";

export type GameServices = {
  /** Tiles and chunks (generates missing chunks). */
  map: FactoryMap;
  /** The terrain generator (libs/engine/generator/map) and its map config. */
  mapGen: MapGenerator;
  /** Runs tile actions (`cmd.*`) and marks changed chunks for saving. */
  actions: TilesActions;
  /** Building generator actions (`createBuilding`…). */
  buildActions: WcBuildActions;
  /** Save queue: local database ↔ server. */
  sync: MapSyncManager;
  /** Chunk deltas: load and save through the local database. */
  persistence: MapWebPersistence;
  /** The browser database (IndexedDB): chunks and potions. */
  db: MapWebDatabase;
  /** Seed and entities (NPCs). */
  world: World;
  /** Player, mouse and view config. */
  state: GameState;
};

/** Build the services once, when the worker starts. */
export function createServices(): GameServices {
  const sync = MapSyncManager.getInstance();
  const model = createMapModel(sync);
  return {
    ...model,
    mapGen: model.map.gen,
    sync,
    persistence: MapWebPersistence.getInstance(),
    db: mapDB,
    state: new GameState(),
  };
}
