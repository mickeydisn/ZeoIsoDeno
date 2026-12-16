import { DrawContext } from "../type.ts";
import { Point } from "../../utils/iso/point.ts";
import { PointIso } from "../../utils/simpleIso/IsometricProjector.ts";

import {
  ASSET_DRAW_H,
  ASSET_DRAW_OFFSET_X,
  ASSET_DRAW_OFFSET_Y,
  ASSET_DRAW_W,
} from "../../asset/assetPlacement.ts";

// The 192x224 cell is drawn at half size, its anchor (the bottom vertex of the
// tile) at (-ASSET_DRAW_OFFSET_X, -ASSET_DRAW_OFFSET_Y) of the drawn image.
// The asset tools use the same numbers for their iso tile guide.
const ASSET_WIDTH = ASSET_DRAW_W;
const ASSET_HEIGHT = ASSET_DRAW_H;
const ASSET_OFFSET_X = ASSET_DRAW_OFFSET_X;
const ASSET_OFFSET_Y = ASSET_DRAW_OFFSET_Y;

/** Draws an isometric asset (image/svg) on the tile. */
export const drawAsset = (
  _ctx: DrawContext,
  x: number,
  y: number,
  itemConf: any,
  currentlvl: number,
) => {
  if (!_ctx.assetLoader) {
    console.warn("AssetLoader not initialized.");
    return;
  }

  try {
    const key = itemConf.key;
    // Cyclically select asset key if an array is provided
    let keySelect = Array.isArray(key)
      ? key[_ctx.frameCount % key.length]
      : key;

    let cimage = _ctx.assetLoader.getAsset(keySelect);

    // If exact key not found, try appending directional suffix
    if (!cimage) {
      const directions = ["_NE", "_NW", "_SW", "_SE"];
      for (const dir of directions) {
        cimage = _ctx.assetLoader.getAsset(keySelect + dir);
        if (cimage) {
          keySelect = keySelect + dir;
          break;
        }
      }
    }

    if (cimage) {
      const off = itemConf.off ? itemConf.off : { x: 0, y: 0 };
      const lvl = currentlvl + (itemConf.lvl || 0) * _ctx.conf.mapGridTileScale;
      const p2 = _ctx.isoProject.translatePoint(
        new PointIso(x + off.x, y + off.y, lvl),
      );

      const p = _ctx.isomer.translatePoint(
        new Point(x + off.x, y + off.y, lvl),
      );
      const scale = _ctx.conf.mapGridTileScale;
      // Use named constants for offsets
      _ctx.canvasCtx.save();
      // this.canvasCtx.globalAlpha = 0.5;
      _ctx.canvasCtx.drawImage(
        cimage,
        p2.x + ASSET_OFFSET_X * scale,
        p2.y + ASSET_OFFSET_Y * scale,
        ASSET_WIDTH * scale,
        ASSET_HEIGHT * scale,
      );
      _ctx.canvasCtx.restore();
    }
  } catch (e) {
    console.error(`Error drawing asset: ${itemConf.key}`, e);
  }
};
