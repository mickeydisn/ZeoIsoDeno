import { TileInfo } from "@iso-game/map/object/tile.ts";
import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import {
  handleAssetGroups,
  handleAssetPreview,
  initAssetGroups,
} from "@iso-web/js/menu/sections/assetMenu.ts";
import {
  screenAction,
  TScreenHandlerAction,
  TScreenHandlerContext,
} from "@iso-game/handlers/screen/contexts.ts";
// -------------------------------------------------

export interface EventAssetGroups extends TBaseMessage<"assetGroups"> {
  groups: Array<{
    mgroup: string;
    group: string;
    imgType: string;
    images: string[];
  }>;
}
export const assetGroups: TScreenHandlerAction<EventAssetGroups> = screenAction<
  EventAssetGroups
>(
  "assetGroups",
  (data: EventAssetGroups, _ctx: TScreenHandlerContext) => {
    initAssetGroups(_ctx.worker, _ctx.handler);
    handleAssetGroups(data.groups);
  },
);

// -------------------------------------------------

export interface EventAssetPreview extends TBaseMessage<"assetPreview"> {
  blobUrl: string;
}
export const assetPreview: TScreenHandlerAction<EventAssetPreview> =
  screenAction<
    EventAssetPreview
  >(
    "assetPreview",
    (data: EventAssetPreview, _ctx: TScreenHandlerContext) => {
      handleAssetPreview(data.blobUrl);
    },
  );

// -------------------------------------------------
