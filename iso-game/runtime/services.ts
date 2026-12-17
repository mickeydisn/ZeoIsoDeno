// The game's services: what handlers, features, tools and render code use.
// Code gets them from `ctx.services` (or, in render code, from the draw
// context), never from `getInstance()` or a module global.
//
// The map model (`map/`, `entity/`) takes what it needs from its caller:
// `createMapModel()` builds the map, the world and the actions with `new`.
// Only the save queue, the persistence and the browser database are still
// singletons (they live in `map/persistence/`).
import type { MapStore } from "@iso-engine/map/store.ts";
import type { GeneratorSource } from "@iso-engine/map/source.ts";
import type { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import { createMapModel } from "@iso-game/runtime/mapModel.ts";
import { MapSyncManager } from "@iso-game/map/persistence/db/mapSyncManager.ts";
import { MapWebPersistence } from "@iso-game/map/persistence/map/mapWebPersistence.ts";
import { CachedSync } from "@iso-game/map/persistence/map/cachedPersistence.ts";
import {
  mapDB,
  type MapWebDatabase,
} from "@iso-game/map/persistence/db/mapWebDatabase.ts";
import { GameState } from "@iso-game/runtime/state/gameState.ts";
import { World } from "@iso-game/world/world.ts";
import { BuildingActions } from "@iso-game/generators/building/buildingActions.ts";

export type GameServices = {
  /** Tiles and chunks (generates missing chunks). */
  map: MapStore;
  /** The terrain generator (@iso-engine/generator/map) and its map config. */
  mapGen: GeneratorSource;
  /** Runs tile actions (`cmd.*`) and marks changed chunks for saving. */
  actions: MapActions;
  /** Building generator actions (`createBuilding`…). */
  buildActions: BuildingActions;
  /** Save queue: local database ↔ server. */
  sync: MapSyncManager;
  /** Chunk deltas: load and save through the local database. */
  persistence: MapWebPersistence;
  /** How the map restores a chunk: local database first, then the server. */
  chunkSync: CachedSync;
  /** The browser database (IndexedDB): chunks and potions. */
  db: MapWebDatabase;
  /** Seed and entities (NPCs). */
  world: World;
  /** Player, mouse and view config. */
  state: GameState;
};

/** Build the services once, when the worker starts. */
export function createServices(): GameServices {
  const persistence = new MapWebPersistence();
  const sync = new MapSyncManager(persistence);
  const chunkSync = new CachedSync(persistence);
  const model = createMapModel(({ map, actions }) => {
    const world = new World();
    const buildActions = new BuildingActions({ world, map, actions });
    return { world, buildActions };
  }, chunkSync);
  // A tile edit marks its chunk for saving.
  model.map.onChange((tile) => {
    const chunk = model.map.getExistingChunk(tile.cx, tile.cy);
    if (chunk) sync.markChunkDirty(chunk);
  });
  return {
    ...model,
    mapGen: model.map.source as GeneratorSource,
    sync,
    persistence,
    chunkSync,
    db: mapDB,
    state: new GameState(),
  };
}
