import type { ToScreenMsgOf } from "@iso-game/protocol/index.ts";
import {
  handleAssetGroups,
  handleAssetPreview,
  initAssetGroups,
} from "@game-page/js/menu/sections/assetMenu.ts";
import {
  screenAction,
  TScreenHandlerAction,
  TScreenHandlerContext,
} from "../contexts.ts";
// -------------------------------------------------

export type EventAssetGroups = ToScreenMsgOf<"assetGroups">;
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

export type EventAssetPreview = ToScreenMsgOf<"assetPreview">;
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
