import { DrawContext, LVL_Z_SCALE_FACTOR } from "./type.ts";
import { Shape } from "@iso-engine/iso/shape.ts";
import { Point } from "@iso-engine/iso/point.ts";
import { _drawTileItem } from "./utils/drawTileUtils.ts";
import { drawShapePaths } from "./utils/drawShapePaths.ts";
import { log } from "@iso-engine/core/log.ts";

const _drawHoverOverlayTile = (
  _ctx: DrawContext,
  xx: number,
  yy: number,
  color: string = "rgba(255, 220, 50, 0.35)",
) => {
  const size = _ctx.conf.mapGridSize;
  if (xx < 1 || xx >= size - 1 || yy < 1 || yy >= size - 1) return;

  if (!_ctx.tilesMatrix?.tiles?.[xx]?.[yy]) return;

  const metaTile = _ctx.tilesMatrix.tiles[xx][yy];
  const LVL_DISPLAY_SCALE = LVL_Z_SCALE_FACTOR * _ctx.conf.mapGridTileScale /
    _ctx.conf.mapGridMod;
  const currentlvl = (metaTile.lvl - _ctx.tilesMatrix.avgLvl) *
    LVL_DISPLAY_SCALE;
  const height = 1;

  const shape = Shape.SurfaceFlat(
    new Point(xx, yy, currentlvl - height),
    1,
    1,
    height,
  );
  drawShapePaths(_ctx, shape, color); // Display hover coordinates for debugging

  const shape2 = Shape.Cylinder(
    new Point(xx + .5, yy + .5, currentlvl),
    .1,
    5,
    height,
  );
};

/**
 * Draws a semi-transparent overlay on the hovered tile for visual feedback.
 */
export const drawHoverOverlay = (
  _ctx: DrawContext,
) => {
  const xx = Math.round(_ctx.gameState.playerUIState.mouseWorldX);
  const yy = Math.round(_ctx.gameState.playerUIState.mouseWorldY);

  const size = _ctx.conf.mapGridSize;
  if (xx < 1 || xx >= size - 1 || yy < 1 || yy >= size - 1) return;
  if (!_ctx.tilesMatrix?.tiles?.[xx]?.[yy]) return;

  const bsize = _ctx.tools.brushStates.getBrushSize();
  if (bsize > 1) {
    const rangeX = Array.from(
      { length: bsize },
      (_, index) =>
        (_ctx.conf.mapGridMod * index) -
        (_ctx.conf.mapGridMod * Math.floor(bsize / 2)) + xx,
    );
    const rangeY = Array.from(
      { length: bsize },
      (_, index) =>
        (_ctx.conf.mapGridMod * index) -
        (_ctx.conf.mapGridMod * Math.floor(bsize / 2)) + yy,
    );

    rangeX.forEach((rx, _idx) => {
      rangeY.forEach((ry, _idy) => {
        _drawHoverOverlayTile(_ctx, rx, ry);
      });
    });
    return;
  }
  _drawHoverOverlayTile(_ctx, xx, yy, "rgba(255, 50, 50, 0.35)");
};

/**
 * Draws a semi-transparent overlay on the hovered tile for visual feedback.
 */
export const drawHoverOverlayCurrent = (
  _ctx: DrawContext,
) => {
  const point = _ctx.tools.tileSelectStates.current;
  const xx = Math.round(
    point.x - _ctx.tilesMatrix.x + _ctx.tilesMatrix.size / 2,
  );
  const yy = Math.round(
    point.y - _ctx.tilesMatrix.y + _ctx.tilesMatrix.size / 2,
  );

  log.debug(xx, yy);
  const size = _ctx.conf.mapGridSize;
  if (xx < 1 || xx >= size - 1 || yy < 1 || yy >= size - 1) return;
  if (!_ctx.tilesMatrix?.tiles?.[xx]?.[yy]) return;

  _drawHoverOverlayTile(_ctx, xx, yy, "rgba(187, 255, 0, 0.55)");
};
