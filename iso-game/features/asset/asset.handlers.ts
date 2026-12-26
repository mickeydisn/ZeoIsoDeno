import { TBaseMessage } from "@iso-game/core/bus/type.ts";
import { gameAction } from "@iso-game/tools/gameAction.ts";
import type {
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import { log } from "@iso-engine/core/log.ts";

/** The asset placed by place_asset, set by `setActiveAsset` / `getAsset`. */
export class AssetState {
  private activeAssetId: string | null = null;

  setActiveAssetId(assetId: string): void {
    this.activeAssetId = assetId;
  }

  getActiveAssetId(): string | null {
    return this.activeAssetId;
  }
}

// ------------------- PRIVATE ------------------
async function _getBlobUrlFromAsset(
  _ctx: TGameHandlerContext,
  assetId: string,
): Promise<string | null> {
  _ctx.tools.state("asset").setActiveAssetId(assetId);
  const assetLoader = _ctx.gameloop.assetLoader;
  if (assetLoader && assetId) {
    try {
      const canvas = assetLoader.getAsset(assetId);
      if (canvas) {
        const blob = await canvas.convertToBlob();
        const blobUrl = URL.createObjectURL(blob);
        return blobUrl;
      }
    } catch (error) {
      log.error("Error generating asset preview:", error);
      return null;
    }
  }
  return null;
}

// -------------------------------------
export interface EventSetActiveAsset extends TBaseMessage<"setActiveAsset"> {
  assetId: string;
}
export const setActiveAsset: TGameHandlerAction<EventSetActiveAsset> =
  gameAction<
    EventSetActiveAsset
  >(
    "setActiveAsset",
    async (data: EventSetActiveAsset, _ctx: TGameHandlerContext) => {
      log.debug("setActiveAsset received:", data.assetId);
      const blobUrl = await _getBlobUrlFromAsset(_ctx, data.assetId);
      if (blobUrl) {
        _ctx.emit("assetPreview", {
          blobUrl: blobUrl,
        });
      }
    },
  );

// -------------------------------------
export interface EventGetAsset extends TBaseMessage<"getAsset"> {
  assetId: string;
}
export const getAsset: TGameHandlerAction<EventGetAsset> = gameAction<
  EventGetAsset
>(
  "getAsset",
  async (data: EventGetAsset, _ctx: TGameHandlerContext) => {
    const blobUrl = await _getBlobUrlFromAsset(_ctx, data.assetId);
    if (blobUrl) {
      return { blobUrl: blobUrl };
    }
  },
);

// -------------------------------------

export const assetHandlers = [
  setActiveAsset,
  getAsset,
] as const;
