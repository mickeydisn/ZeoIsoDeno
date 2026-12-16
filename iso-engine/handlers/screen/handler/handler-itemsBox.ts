import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import {
  screenAction,
  TScreenHandlerAction,
  TScreenHandlerContext,
} from "@iso-game/handlers/screen/contexts.ts";
import type { ItemsBox } from "@iso-game/map/object/itemsBox.ts";
import {
  handleItemsBoxCreated,
  handleItemsBoxOverlayOpen,
  handleItemsBoxPicked,
  handleItemsBoxUpdated,
} from "@iso-web/js/menu/sections/assetMenu.ts";

// -------------------------------------------------

export interface EventItemsBoxCreated extends TBaseMessage<"itemsBoxCreated"> {
  box: ItemsBox;
}
export const itemsBoxCreated: TScreenHandlerAction<EventItemsBoxCreated> =
  screenAction<EventItemsBoxCreated>(
    "itemsBoxCreated",
    (data: EventItemsBoxCreated, _ctx: TScreenHandlerContext) => {
      handleItemsBoxCreated(data.box);
    },
  );

// -------------------------------------------------

export interface EventItemsBoxUpdated extends TBaseMessage<"itemsBoxUpdated"> {
  box: ItemsBox;
}
export const itemsBoxUpdated: TScreenHandlerAction<EventItemsBoxUpdated> =
  screenAction<EventItemsBoxUpdated>(
    "itemsBoxUpdated",
    (data: EventItemsBoxUpdated, _ctx: TScreenHandlerContext) => {
      handleItemsBoxUpdated(data.box);
    },
  );

// -------------------------------------------------

export interface EventItemsBoxPicked extends TBaseMessage<"itemsBoxPicked"> {
  box: ItemsBox;
}
export const itemsBoxPicked: TScreenHandlerAction<EventItemsBoxPicked> =
  screenAction<EventItemsBoxPicked>(
    "itemsBoxPicked",
    (data: EventItemsBoxPicked, _ctx: TScreenHandlerContext) => {
      handleItemsBoxPicked(data.box);
    },
  );

// -------------------------------------------------

export interface EventItemsBoxOverlayOpen
  extends TBaseMessage<"itemsBoxOverlayOpen"> {
  box: ItemsBox;
}
export const itemsBoxOverlayOpen: TScreenHandlerAction<EventItemsBoxOverlayOpen> =
  screenAction<EventItemsBoxOverlayOpen>(
    "itemsBoxOverlayOpen",
    (data: EventItemsBoxOverlayOpen, _ctx: TScreenHandlerContext) => {
      handleItemsBoxOverlayOpen(data.box);
    },
  );

// -------------------------------------------------

export interface EventItemsBoxCleared extends TBaseMessage<"itemsBoxCleared"> {}
export const itemsBoxCleared: TScreenHandlerAction<EventItemsBoxCleared> =
  screenAction<EventItemsBoxCleared>(
    "itemsBoxCleared",
    (data: EventItemsBoxCleared, _ctx: TScreenHandlerContext) => {
      console.log("[ItemsBox] Cleared");
    },
  );
