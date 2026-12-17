import {
  type BaseTileActionConfig,
  defineAction,
} from "@iso-engine/map/actions/utils/types.ts";
import type { MapActions } from "@iso-engine/map/actions/mapActions.ts";
import type { RecordRawItem } from "@iso-engine/map/source.ts";
import type { GameTile } from "./gameTile.ts";

type TemporaryItemConfig = BaseTileActionConfig & {
  assetKey?: string;
  h?: number;
};

/** The tiles that hold a transient preview item, until the next frame clears them. */
export const listTilesWithTempItems: GameTile[] = [];

/** Clears every transient preview item placed on tiles. */
export function clearAllTemporaryItems(): void {
  listTilesWithTempItems.forEach((tile) => tile.clearTemporaryItems());
  listTilesWithTempItems.length = 0;
}

// temporaryItemsForceKey — sets a transient display item (preview / selection)
export const temporaryItemsForceKey = defineAction<
  "temporaryItemsForceKey",
  TemporaryItemConfig
>(
  "temporaryItemsForceKey",
  (conf, ctx) => {
    if (!conf.assetKey) return;
    const tile = ctx.map.getTile(conf.x, conf.y) as GameTile;
    const record: RecordRawItem = {
      t: "Asset",
      key: conf.assetKey,
      lvl: conf.h ?? 0,
    };
    tile.temporaryItems.splice(0, tile.temporaryItems.length);
    tile.temporaryItems.push(record);
    listTilesWithTempItems.push(tile);
  },
  {
    label: "Item-Temp (preview)",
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

/** The actions only the game has. */
export const GAME_ACTIONS = [temporaryItemsForceKey] as const;

export function registerGameActions(actions: MapActions): void {
  for (const action of GAME_ACTIONS) actions.register(action);
}
