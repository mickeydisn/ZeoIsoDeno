import { RecordRawItem } from "@iso-engine/map/source.ts";
import { BaseTileActionConfig, defineAction } from "../../utils/types.ts";
import { withShape } from "../../utils/withShape.ts";

// ---------------------
// Config
// ---------------------

export type ItemKeyConfig = BaseTileActionConfig & {
  assetKey?: string;
  h?: number;
  off?: { x: number; y: number };
  /** The item stands on b[0] x b[1] tiles from this one (itemAddKey). */
  b?: [number, number];
};

// ---------------------
// itemAddKey — appends an asset item without clearing existing ones
// ---------------------

export const itemAddKey = defineAction<"itemAddKey", ItemKeyConfig>(
  "itemAddKey",
  (conf, ctx) => {
    if (!conf.assetKey) return;
    const tile = ctx.map.getTile(conf.x, conf.y);
    tile.items.push({
      t: "Asset",
      key: conf.assetKey,
      lvl: conf.h ?? 0,
      off: conf.off,
      ...(conf.b ? { b: conf.b } : {}),
    });
  },
  {
    label: "Item-Add",
    fields: [
      { key: "assetKey", type: "text", label: "Item Key", default: "" },
      {
        key: "h",
        type: "number",
        label: "Height Offset",
        default: 0,
        min: -10,
        max: 10,
      },
    ],
  },
);

// ---------------------
// itemForceKey — replaces all items with a single asset
// ---------------------

export const itemForceKey = defineAction<"itemForceKey", ItemKeyConfig>(
  "itemForceKey",
  (conf, ctx) => {
    if (!conf.assetKey) return;
    const tile = ctx.map.getTile(conf.x, conf.y);
    tile.clearItem();
    tile.items.push({
      t: "Asset",
      key: conf.assetKey,
      lvl: conf.h ?? 0,
      off: conf.off,
    });
  },
  {
    label: "Item-Force",
    description: "Replaces all items on a tile with a single asset",
    fields: [
      { key: "assetKey", type: "text", label: "Item Key", default: "" },
      {
        key: "h",
        type: "number",
        label: "Height Offset",
        default: 0,
        min: -10,
        max: 10,
      },
    ],
  },
);

// ---------------------
// clearItem — removes all items from a tile
// ---------------------

export const clearItem = defineAction<"clearItem", BaseTileActionConfig>(
  "clearItem",
  (conf, ctx) => {
    const tile = ctx.map.getTile(conf.x, conf.y);
    tile.clearItem();
  },
  {
    label: "Items-Clear",
    fields: [],
  },
);

export const clearItemSquare = withShape(clearItem, "clearItemSquare");
