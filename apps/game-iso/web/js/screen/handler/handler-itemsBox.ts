import type { ToScreenMsgOf } from "@iso-game/protocol/index.ts";
import {
  screenAction,
  TScreenHandlerAction,
  TScreenHandlerContext,
} from "../contexts.ts";
import {
  handleItemsBoxCreated,
  handleItemsBoxOverlayOpen,
  handleItemsBoxPicked,
  handleItemsBoxUpdated,
} from "@game-page/js/menu/sections/assetMenu.ts";

// -------------------------------------------------

export type EventItemsBoxCreated = ToScreenMsgOf<"itemsBoxCreated">;
export const itemsBoxCreated: TScreenHandlerAction<EventItemsBoxCreated> =
  screenAction<EventItemsBoxCreated>(
    "itemsBoxCreated",
    (data: EventItemsBoxCreated, _ctx: TScreenHandlerContext) => {
      handleItemsBoxCreated(data.box);
    },
  );

// -------------------------------------------------

export type EventItemsBoxUpdated = ToScreenMsgOf<"itemsBoxUpdated">;
export const itemsBoxUpdated: TScreenHandlerAction<EventItemsBoxUpdated> =
  screenAction<EventItemsBoxUpdated>(
    "itemsBoxUpdated",
    (data: EventItemsBoxUpdated, _ctx: TScreenHandlerContext) => {
      handleItemsBoxUpdated(data.box);
    },
  );

// -------------------------------------------------

export type EventItemsBoxPicked = ToScreenMsgOf<"itemsBoxPicked">;
export const itemsBoxPicked: TScreenHandlerAction<EventItemsBoxPicked> =
  screenAction<EventItemsBoxPicked>(
    "itemsBoxPicked",
    (data: EventItemsBoxPicked, _ctx: TScreenHandlerContext) => {
      handleItemsBoxPicked(data.box);
    },
  );

// -------------------------------------------------

export type EventItemsBoxOverlayOpen = ToScreenMsgOf<"itemsBoxOverlayOpen">;
export const itemsBoxOverlayOpen: TScreenHandlerAction<EventItemsBoxOverlayOpen> =
  screenAction<EventItemsBoxOverlayOpen>(
    "itemsBoxOverlayOpen",
    (data: EventItemsBoxOverlayOpen, _ctx: TScreenHandlerContext) => {
      handleItemsBoxOverlayOpen(data.box);
    },
  );

// -------------------------------------------------

export type EventItemsBoxCleared = ToScreenMsgOf<"itemsBoxCleared">;
export const itemsBoxCleared: TScreenHandlerAction<EventItemsBoxCleared> =
  screenAction<EventItemsBoxCleared>(
    "itemsBoxCleared",
    (data: EventItemsBoxCleared, _ctx: TScreenHandlerContext) => {
      console.log("[ItemsBox] Cleared");
    },
  );
