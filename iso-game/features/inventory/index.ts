// The player's bag (bag.ts): filled by the boxes of the map.
// Messages of the player's bag: items boxes and potions go into the same inventory.
import { emitNews } from "@iso-game/protocol/toScreen.ts";
import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import { gameAction } from "@iso-game/tools/gameAction.ts";
import { defineFeature } from "@iso-game/tools/feature.ts";
import type { TGameHandlerAction, TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { findItemsBox, replaceItemsBox } from "@iso-game/features/itemsBox/itemsBox.tiles.ts";
import { emptyBag, type Inventory, readBag, takeStacks } from "@iso-game/map/object/bag.ts";

/** The bag of the player in the worker. The page keeps it between visits (`setBag` / `bagChanged`). */
export class InventoryState {
  bag: Inventory = emptyBag();
}

// -------------------------------------
/** The bag the page saved, sent back at start. */
export interface EventSetBag extends TBaseMessage<"setBag"> {
  bag: unknown;
}
export const setBag: TGameHandlerAction<EventSetBag> = gameAction<EventSetBag>(
  "setBag",
  (data: EventSetBag, ctx: TGameHandlerContext) => {
    ctx.tools.state("inventory").bag = readBag(data.bag);
    emitNews(ctx.emit, "bagChanged", { bag: ctx.tools.state("inventory").bag });
  },
);

// -------------------------------------
/** Empty a box of the map into the bag; what does not fit stays in the box. */
export interface EventTakeItemsBox extends TBaseMessage<"takeItemsBox"> {
  boxId: string;
}
export const takeItemsBox: TGameHandlerAction<EventTakeItemsBox> = gameAction<EventTakeItemsBox>(
  "takeItemsBox",
  (data: EventTakeItemsBox, ctx: TGameHandlerContext) => {
    const box = findItemsBox(ctx.services, data.boxId);
    if (!box?.content.items?.length) return;
    const state = ctx.tools.state("inventory");
    const { bag, left } = takeStacks(state.bag, box.content.items);
    state.bag = bag;
    const emptied = { ...box, content: { ...box.content, items: left }, updatedAt: Date.now() };
    replaceItemsBox(ctx.services, emptied);
    ctx.emit("itemsBoxUpdated", { box: emptied });
    emitNews(ctx.emit, "bagChanged", { bag });
  },
);

export const inventoryHandlers = [setBag, takeItemsBox] as const;

/** The player's bag (bag.ts): filled by the boxes of the map. */
export const inventoryFeature = defineFeature({
  id: "inventory",
  handlers: inventoryHandlers,
  state: () => new InventoryState(),
});
