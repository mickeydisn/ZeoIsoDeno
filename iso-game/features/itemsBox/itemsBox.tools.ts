import { type AnyTool, defineTool } from "@iso-game/tools/type.ts";
import { setItemsBoxAt } from "@iso-game/features/itemsBox/itemsBox.tiles.ts";
import { log } from "@iso-engine/core/log.ts";

export const placeItemsBoxTool = defineTool({
  key: "place_itemsbox",
  name: "Place ItemsBox",
  icon: "📦",
  category: "asset",
  execute({ x, y }, ctx) {
    const box = ctx.tools.state("itemsBox").getSelectedItemsBox();
    if (!box) {
      log.debug("No ItemsBox selected!");
      return { ok: false, reason: "No ItemsBox selected" };
    }
    setItemsBoxAt(ctx.services, x, y, box);
    log.debug(`Placed ItemsBox "${box.title}" at (${x}, ${y})`);
    return { ok: true };
  },
});

/** The feature's tools (typed: see `Feature` in tools/feature.ts). */
export const itemsBoxTools: readonly AnyTool[] = [
  placeItemsBoxTool,
];
