/**
 * Every event the worker sends to the web app.
 *
 * The worker sends them with `ctx.emit(name, payload)` (or
 * `GameMessageHandler.emit`), checked against `ToScreen`. The web app
 * implements `ScreenHandlers<…>` (apps/game-iso/web/js/screen/): an event
 * with no handler is a type error there.
 */
import type { ItemsBox, Potion, TileInfo } from "./types.ts";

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
}

export type ToScreenName = keyof ToScreen;

/** The message as it travels: `{ action, pingId?, ...payload }`. */
export type ToScreenMsgOf<K extends ToScreenName> =
  & { action: K; pingId?: string }
  & ToScreen[K];

/** Union of every worker → screen message. */
export type ToScreenMsg = { [K in ToScreenName]: ToScreenMsgOf<K> }[ToScreenName];

/** `ctx.emit` signature. */
export type TEmit = <K extends ToScreenName>(name: K, payload: ToScreen[K]) => void;

/** What the web app must implement: one handler per event. */
export type ScreenHandlers<TCtx> = {
  [K in ToScreenName]: (data: ToScreenMsgOf<K>, ctx: TCtx) => unknown;
};
