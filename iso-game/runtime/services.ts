// The game's services: what handlers, features, tools and render code use.
// Code gets them from `ctx.services` (or, in render code, from the draw
// context), never from `getInstance()` or a module global.
//
// The map model (`map/`, `entity/`) takes what it needs from its caller:
// `createMapModel()` builds the map, the world and the actions with `new`.
// Each world has its own browser database (the "default" world keeps the
// game's historical one).
import type { MapStore } from "@iso-engine/map/store.ts";
import type { GeneratorSource } from "@iso-engine/generator/map/source.ts";
import type { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import { createMapModel } from "@iso-game/runtime/mapModel.ts";
import { MapSaveQueue } from "@iso-game/map/persistence/db/mapSaveQueue.ts";
import { MapWebPersistence } from "@iso-game/map/persistence/map/mapWebPersistence.ts";
import { webSync } from "@iso-game/map/persistence/map/webSync.ts";
import {
  createMapDB,
  type MapWebDatabase,
} from "@iso-game/map/persistence/db/mapWebDatabase.ts";
import { GameState } from "@iso-game/runtime/state/gameState.ts";
import { World } from "@iso-game/world/world.ts";
import { GAME2_OPTIONS, type GameOptions } from "@iso-game/protocol/gameOptions.ts";
import { BuildingActions } from "@iso-game/generators/building/buildingActions.ts";

export type ServicesOptions = {
  /** The saved world to play (its own IndexedDB). Default "default". */
  world?: string;
};

/**
 * Read the options from a worker URL query: `?world=<name>`.
 * The worker's services are built when it starts, before any message.
 */
export function servicesOptionsFromSearch(search: string): ServicesOptions {
  return { world: new URLSearchParams(search).get("world") || undefined };
}

export type GameServices = {
  /** The world played ("default" = the game). */
  worldName: string;
  /** Tiles and chunks (generates missing chunks). */
  map: MapStore;
  /** The terrain generator (@iso-engine/generator/map) and its map config. */
  mapGen: GeneratorSource;
  /** Runs tile actions (`cmd.*`) and marks changed chunks for saving. */
  actions: MapActions;
  /** Building generator actions (`createBuilding`…). */
  buildActions: BuildingActions;
  /** Save queue: changed chunks to the browser database. */
  saver: MapSaveQueue;
  /** Chunk deltas: load and save through the local database. */
  persistence: MapWebPersistence;
  /** The browser database (IndexedDB): chunks and potions. */
  db: MapWebDatabase;
  /** Seed and entities (NPCs). */
  world: World;
  /** Player, mouse and view config. */
  state: GameState;
  /** What the page asked for (`initWorker`); GAME2_OPTIONS until then. */
  options: GameOptions;
};

/** Build the services once, when the worker starts. */
export function createServices(opts: ServicesOptions = {}): GameServices {
  const worldName = opts.world || "default";
  const persistence = new MapWebPersistence(createMapDB(worldName));
  const saver = new MapSaveQueue(persistence);
  const model = createMapModel(({ map, actions }) => {
    const world = new World();
    const buildActions = new BuildingActions({ world, map, actions });
    return { world, buildActions };
  }, webSync(persistence));
  // A tile edit marks its chunk for saving.
  model.map.onChange((tile) => {
    const chunk = model.map.getExistingChunk(tile.cx, tile.cy);
    if (chunk) saver.markChunkDirty(chunk);
  });
  return {
    ...model,
    worldName,
    mapGen: model.map.source as GeneratorSource,
    saver,
    persistence,
    db: persistence.db,
    state: new GameState(),
    options: { ...GAME2_OPTIONS },
  };
}
