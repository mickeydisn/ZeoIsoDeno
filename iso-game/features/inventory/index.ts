import { defineFeature } from "@iso-game/tools/feature.ts";
import { inventoryHandlers } from "./inventory.handlers.ts";
import { InventoryState } from "./inventory.state.ts";

/** The player's bag (bag.ts): filled by the boxes of the map. */
export const inventoryFeature = defineFeature({
  id: "inventory",
  handlers: inventoryHandlers,
  state: () => new InventoryState(),
});
