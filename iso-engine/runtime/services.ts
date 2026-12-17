// The game's services: what handlers, features, tools and render code use.
// Code gets them from `ctx.services` (or, in render code, from the draw
// context), never from `getInstance()` or a module global.
//
// The map model (`map/`, `entity/`) still uses its own singletons inside
// (Phases 9–10 rewrite it). `createServices()` hands out those same
// instances, so the game and the map model share one map, one world and
// one save queue.
import { World } from "@iso-game/word.ts";
import { FactoryMap } from "@iso-game/map/factory/factoryMap.ts";
import { TilesActions } from "@iso-game/map/action/tilesActions.ts";
import { WcBuildActions } from "@iso-game/map/generator/wcBuilding2/wcBuildAction.ts";
import { MapGenerator } from "@iso-game/map/factory/mapGenerator.ts";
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
  return {
    map: FactoryMap.getInstance(),
    mapGen: MapGenerator.getInstance(),
    actions: TilesActions.getInstance(),
    buildActions: WcBuildActions.getInstance(),
    sync: MapSyncManager.getInstance(),
    persistence: MapWebPersistence.getInstance(),
    db: mapDB,
    // The same World as the map model's (`TilesActions` and the generators
    // read `World.getInstance()`): before, the worker made a second one.
    world: World.getInstance(),
    state: new GameState(),
  };
}
