import { DrawContext, LVL_Z_SCALE_FACTOR } from "./type.ts";
import { Shape } from "@iso-engine/iso/shape.ts";
import { Point } from "@iso-engine/iso/point.ts";
import { _drawTileItem } from "./utils/drawTileUtils.ts";
import { drawShapePaths } from "./utils/drawShapePaths.ts";
import { SpriteQueue } from "./spriteQueue.ts";
import { groupLabels } from "./anim/spriteAnimator.ts";

/** Still asset drawn while the animation frames are not loaded. */
const PLAYER_FALLBACK_KEY = "astronautB_";

/**
 * Queues the player sprite (drawn in depth order by SpriteQueue, so the
 * front tiles do not paint over it when its offset is negative).
 */
export const drawPlayer = (
  _ctx: DrawContext,
  x: number,
  y: number,
  sprites: SpriteQueue,
) => {
  const size = _ctx.conf.mapGridSize;
  const xx = size - x - 1;
  const yy = size - y - 1;
  // Get the Matrix to display
  const metaTile = _ctx.tilesMatrix.tiles[xx][yy];
  // Factor applied to raw level difference to get display level
  const LVL_DISPLAY_SCALE = LVL_Z_SCALE_FACTOR * _ctx.conf.mapGridTileScale /
    _ctx.conf.mapGridMod;
  const player = _ctx.gameState.playerState;

  // Player raw level: its tile, plus the height already climbed on a step.
  const playerLvl = metaTile.lvl + player.climbRise;
  // Display level (Z) of the player and of its tile outline, relative to
  // the grid centre level (avgLvl), like the tiles.
  const currentlvl = (playerLvl - _ctx.tilesMatrix.avgLvl) *
    LVL_DISPLAY_SCALE;

  const assetList = _ctx.assetLoader?.assetList;
  let key = _ctx.playerAnim.update({
    now: performance.now(),
    x: player.xf,
    y: player.yf,
    dir: player.direction,
    climbing: player.climb !== null && !player.climb.falling,
    falling: player.climb?.falling ?? false,
    labelsOf: (group) => groupLabels(assetList, group),
  });
  if (!_ctx.assetLoader?.getAsset(key)) {
    key = PLAYER_FALLBACK_KEY + player.direction;
  }

  const items = [];
  items.push({
    t: "Svg",
    key,
    off: {
      x: (player.xf - player.x) / _ctx.conf.mapGridMod,
      y: (player.yf - player.y) / _ctx.conf.mapGridMod,
    },
  });

  if (_ctx.conf.mapGridSize < 60) {
    const item = items[0];
    sprites.push(_ctx, xx, yy, item.off, 0, () => {
      _ctx.canvasCtx.save();
      // Debug: player tile outline
      const shape2 = Shape.SurfaceFlat(
        new Point(xx, yy, currentlvl - 1),
        1,
        1,
        1,
      );
      _ctx.canvasCtx.strokeStyle = "#FF0000";
      drawShapePaths(_ctx, shape2);
      _drawTileItem(_ctx, xx, yy, metaTile, item, currentlvl);
      _ctx.canvasCtx.restore();
    }, playerLvl);
  }
};
