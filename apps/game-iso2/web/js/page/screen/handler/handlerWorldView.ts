// The game page does not use the world view events (apps/game-world does):
// each one only needs a handler here, so the protocol stays complete.
import type { ToScreenMsgOf } from "@iso-game/protocol/index.ts";
import {
  screenAction,
  TScreenHandlerAction,
  TScreenHandlerContext,
} from "../contexts.ts";

export type EventWorldReady = ToScreenMsgOf<"worldReady">;
export const worldReady: TScreenHandlerAction<EventWorldReady> = screenAction<
  EventWorldReady
>("worldReady", (_data: EventWorldReady, _ctx: TScreenHandlerContext) => {});

export type EventRegionTiles = ToScreenMsgOf<"regionTiles">;
export const regionTiles: TScreenHandlerAction<EventRegionTiles> = screenAction<
  EventRegionTiles
>("regionTiles", (_data: EventRegionTiles, _ctx: TScreenHandlerContext) => {});

export type EventCellDetail = ToScreenMsgOf<"cellDetail">;
export const cellDetail: TScreenHandlerAction<EventCellDetail> = screenAction<
  EventCellDetail
>("cellDetail", (_data: EventCellDetail, _ctx: TScreenHandlerContext) => {});

export type EventEntities = ToScreenMsgOf<"entities">;
export const entities: TScreenHandlerAction<EventEntities> = screenAction<
  EventEntities
>("entities", (_data: EventEntities, _ctx: TScreenHandlerContext) => {});

export type EventSyncStatus = ToScreenMsgOf<"syncStatus">;
export const syncStatus: TScreenHandlerAction<EventSyncStatus> = screenAction<
  EventSyncStatus
>("syncStatus", (_data: EventSyncStatus, _ctx: TScreenHandlerContext) => {});
