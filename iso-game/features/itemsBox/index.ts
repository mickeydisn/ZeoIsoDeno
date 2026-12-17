import { defineFeature } from "@iso-game/tools/feature.ts";
import type { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { itemsBoxTools } from "@iso-game/features/itemsBox/itemsBox.tools.ts";
import { itemsBoxHandlers } from "@iso-game/features/itemsBox/itemsBox.handlers.ts";
import { ItemsBoxState } from "@iso-game/features/itemsBox/itemsBox.state.ts";
import { itemsBoxAt } from "@iso-game/features/itemsBox/itemsBox.tiles.ts";

/** Text boxes placed on tiles; the menu edits them. */
export const itemsBoxFeature = defineFeature({
  id: "itemsBox",
  tools: itemsBoxTools,
  handlers: itemsBoxHandlers,
  state: () => new ItemsBoxState(),
  // While the menu waits for a box picked on the map, a click picks the box
  // of the tile instead of running the tool.
  beforeClick(tile: { x: number; y: number }, ctx: TGameHandlerContext): boolean {
    const state = ctx.tools.state("itemsBox");
    if (!state.isSelectingFromMap()) return false;
    const box = itemsBoxAt(ctx.services, tile.x, tile.y);
    if (box) {
      state.setSelectedItemsBox(box);
      state.setSelectingTile(false);
      ctx.emit("itemsBoxPicked", { box });
    }
    return true;
  },
});
