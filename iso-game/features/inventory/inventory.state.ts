import { emptyBag, type Inventory } from "@iso-game/map/object/bag.ts";

/** The bag of the player in the worker. The page keeps it between visits (`setBag` / `bagChanged`). */
export class InventoryState {
  bag: Inventory = emptyBag();
}
