import { type AnyTool, brushTool, defineTool } from "@iso-game/tools/type.ts";
import { cmd } from "@iso-engine/map/actions/builder/cmd.ts";
import { log } from "@iso-engine/core/log.ts";

export const assetPickerTool = defineTool({
  key: "asset_picker",
  name: "Asset Picker",
  icon: "📂",
  category: "asset",
  execute(_input, ctx) {
    // Does nothing on click: the menu shows the asset browser, and
    // place_asset places the chosen asset.
    const activeAsset = ctx.tools.state("asset").getActiveAssetId();
    log.debug(`Asset Picker active with asset: ${activeAsset}`);
    return { ok: true };
  },
});

export const placeAssetTool = defineTool({
  key: "place_asset",
  name: "Place Asset",
  icon: "🖼️",
  category: "asset",
  execute({ x, y }, ctx) {
    const assetId = ctx.tools.state("asset").getActiveAssetId();
    if (!assetId) {
      log.debug("No asset selected!");
      return { ok: false, reason: "No asset selected" };
    }
    log.debug(`Placing asset ${assetId} at (${x}, ${y})`);
    ctx.services.actions.doAction(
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

/** The feature's tools (typed: see `Feature` in tools/feature.ts). */
export const assetTools: readonly AnyTool[] = [
  assetPickerTool,
  placeAssetTool,
  clearItemsTool,
];
