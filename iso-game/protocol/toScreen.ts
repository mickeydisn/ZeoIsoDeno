/**
 * Every event the worker sends to the web app.
 *
 * The worker sends them with `ctx.emit(name, payload)` (or
 * `GameMessageHandler.emit`), checked against `ToScreen`. The web app
 * implements `ScreenHandlers<…>` (apps/game-iso/web/js/screen/): an event
 * with no handler is a type error there.
 */
import type { Inventory, ItemsBox, Potion, TileInfo } from "./types.ts";
import type { Inspected } from "./types.ts";
import type { PackedRegion } from "@iso-engine/world/view.ts";

export interface AssetGroup {
  mgroup: string;
  group: string;
  imgType: string;
  images: string[];
}

export interface InfoCardPosition {
  cardId: string;
  x: number;
  y: number;
  distance: number;
  title?: string;
  itemsBoxId?: string;
  tileX?: number;
  tileY?: number;
}

// ── World view (the headless top-down view, apps/game-world) ───────────────

/** A building seen in a region: where it is and what it is made of. */
export interface ViewBuilding {
  id: number;
  /** The building config name (iso-config/building-config). */
  config: string;
  /** Where the generator started it. */
  x: number;
  y: number;
  /** Tiles of the building inside the asked region. */
  tiles: number;
  /** Bounding box of those tiles (both corners included). */
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

/** A city placed in this session (the game keeps no city list on disk). */
export interface ViewCity {
  id: number;
  name: string;
  x: number;
  y: number;
  /** Road nodes of the city (capped at 200). */
  nodes: { x: number; y: number }[];
}

/** A citizen: position in tiles, fractions included. */
export interface ViewEntity {
  id: number;
  x: number;
  y: number;
  kind: string;
  name: string;
  direction: string;
}

/** Event name → payload (without `action`). */
export interface ToScreen {
  FPS: { fps: number };
  tileInfo: { tile: TileInfo };
  infoCardPositions: { cards: InfoCardPosition[] };
  assetGroups: { groups: AssetGroup[] };
  assetPreview: { blobUrl: string };
  toolExecuted: { toolId: string | null; success: boolean; reason?: string };
  potionDBSynced: { potions: Potion[]; error?: string };
  itemsBoxCreated: { box: ItemsBox };
  itemsBoxUpdated: { box: ItemsBox };
  itemsBoxPicked: { box: ItemsBox };
  itemsBoxOverlayOpen: { box: ItemsBox };
  itemsBoxCleared: Record<never, never>;
  /** The headless view is started: the world, and how its saves behave. */
  worldReady: { world: string; autoSync: boolean; pending: number };
  /** The tiles of the watched region, packed, with its buildings and cities. */
  regionTiles: {
    region: PackedRegion;
    /** false: some chunks still read their saved tiles; ask again soon. */
    loaded: boolean;
    buildings: ViewBuilding[];
    cities: ViewCity[];
  };
  /** One cell, in full. */
  cellDetail: {
    x: number;
    y: number;
    tile: TileInfo;
    /** Differs from the generated original (has something to save). */
    changed: boolean;
    building: ViewBuilding | null;
    entities: ViewEntity[];
  };
  /** The citizens, at most 5 times a second, while a view is active. */
  entities: { entities: ViewEntity[] };
  /** Chunks waiting for the server; pushed / failed after a sync. */
  syncStatus: { pending: number; pushed?: number; failed?: number };
}

/**
 * The events the page of version 1 does not know: sent only when a page asked for them
 * (protocol/gameOptions.ts), with `emitNews`.
 */
export interface ToScreenNews {
  /** The tile the player stands on, when it changed. */
  playerAt: { x: number; y: number };
  /** The player's bag, after anything changed it. */
  bagChanged: { bag: Inventory };
  /** A new day started (also the answer to `setClock`). */
  newDay: { day: number; hour: number; time: number; text: string };
  /** Tap with no tool: what is on the tile. */
  inspected: { found: Inspected };
  /** Something failed in the worker: the page shows it. */
  gameError: { message: string };
}

export type ToScreenAll = ToScreen & ToScreenNews;
export type ToScreenName = keyof ToScreen;

/** The message as it travels: `{ action, pingId?, ...payload }`. */
export type ToScreenMsgOf<K extends keyof ToScreenAll> =
  & { action: K; pingId?: string }
  & ToScreenAll[K];

/** Union of every worker → screen message. */
export type ToScreenMsg = { [K in ToScreenName]: ToScreenMsgOf<K> }[ToScreenName];

/** `ctx.emit` signature. */
export type TEmit = <K extends ToScreenName>(name: K, payload: ToScreen[K]) => void;

/** What the web app must implement: one handler per event. */
export type ScreenHandlers<TCtx, E extends keyof ToScreenAll = ToScreenName> = {
  [K in E]: (data: ToScreenMsgOf<K>, ctx: TCtx) => unknown;
};

/** `emit` for an event of `ToScreenNews`: the caller has checked that the page asked for it. */
export const emitNews = <K extends keyof ToScreenNews>(emit: TEmit, name: K, payload: ToScreenNews[K]): void =>
  (emit as unknown as (name: K, payload: ToScreenNews[K]) => void)(name, payload);
