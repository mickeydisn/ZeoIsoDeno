import { brushTool, defineTool } from "@iso-game/tools/type.ts";
import { cmd } from "@iso-game/map/action/builder/cmd.ts";
import { TilesActions } from "@iso-game/map/action/tilesActions.ts";
import { FactoryMap } from "@iso-game/map/factory/factoryMap.ts";
import { mapSyncManager } from "@iso-game/map/persistence/db/mapSyncManager.ts";

export const assetPickerTool = defineTool({
  key: "asset_picker",
  name: "Asset Picker",
  icon: "📂",
  category: "asset",
  execute(_input, ctx) {
    // Does nothing on click: the menu shows the asset browser, and
    // place_asset places the chosen asset.
    const activeAsset = ctx.tools.assetStates.getActiveAssetId();
    console.log(`Asset Picker active with asset: ${activeAsset}`);
    return { ok: true };
  },
});

export const placeAssetTool = defineTool({
  key: "place_asset",
  name: "Place Asset",
  icon: "🖼️",
  category: "asset",
  execute({ x, y }, ctx) {
    const assetId = ctx.tools.assetStates.getActiveAssetId();
    if (!assetId) {
      console.log("No asset selected!");
      return { ok: false, reason: "No asset selected" };
    }
    console.log(`Placing asset ${assetId} at (${x}, ${y})`);
    TilesActions.getInstance().doAction(
      cmd.itemForceKey({ x, y, assetKey: assetId }),
    );
    return { ok: true };
  },
});

export const clearItemsTool = brushTool({
  key: "clear_items",
  name: "Clear Items",
  icon: "🧹",
  category: "asset",
  action: (p) => cmd.clearItemSquare(p),
});

export const placeItemsBoxTool = defineTool({
  key: "place_itemsbox",
  name: "Place ItemsBox",
  icon: "📦",
  category: "asset",
  execute({ x, y }, ctx) {
    const box = ctx.tools.itemsBoxStates.getSelectedItemsBox();
    if (!box) {
      console.log("No ItemsBox selected!");
      return { ok: false, reason: "No ItemsBox selected" };
    }
    const tile = FactoryMap.getInstance().getTile(x, y);
    tile.itemsBox = box;
    const chunk = tile.getChuck;
    if (chunk) {
      mapSyncManager.markChunkDirty(chunk);
    }
    console.log(`Placed ItemsBox "${box.title}" at (${x}, ${y})`);
    return { ok: true };
  },
});

export const assetTools = [
  assetPickerTool,
  placeAssetTool,
  clearItemsTool,
  placeItemsBoxTool,
];
