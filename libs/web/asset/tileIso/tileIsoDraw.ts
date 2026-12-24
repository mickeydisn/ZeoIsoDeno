/// <reference lib="dom" />
/**
 * Tile iso on a canvas: the guide over a cell (the game's tile in blue, the
 * row's form in red), the mask (erased from the cell, exported), and the
 * pixels of a cell for the auto fit. Geometry: @iso-engine/asset/tileIso/.
 */
import {
  TILE_ISO,
  TILE_ISO_COLORS as COL,
  type TileIsoConf,
} from "@iso-engine/asset/tileIso/tileIsoConfig.ts";
import {
  formDraw,
  maskArea,
  type Pt,
  tileDiamond,
} from "@iso-engine/iso/tileOutline.ts";
import { type PixelStats, pixelStats } from "@iso-engine/asset/tileIso/fit.ts";

export interface TileIsoView {
  /** The game's tile (blue). */
  tile: boolean;
  /** The row's form (red) and its mask. */
  form: boolean;
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function path(ctx: Ctx, pts: Pt[], x: number, y: number, close: boolean): void {
  ctx.beginPath();
  pts.forEach((
    p,
    i,
  ) => (i ? ctx.lineTo(x + p.x, y + p.y) : ctx.moveTo(x + p.x, y + p.y)));
  if (close) ctx.closePath();
}

/** Draws the guide of cell (x, y) (its top-left): the tile, then the form of `conf` turned for `dir`. */
export function drawTileIsoGuide(
  ctx: Ctx,
  x: number,
  y: number,
  conf: TileIsoConf,
  dir: string | undefined,
  view: TileIsoView,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, TILE_ISO.cellW, TILE_ISO.cellH);
  ctx.clip();
  ctx.lineJoin = "round";
  if (view.form && conf.mask !== "off") drawMaskShade(ctx, x, y, conf, dir);
  if (view.tile) {
    path(ctx, tileDiamond(), x, y, true);
    ctx.fillStyle = COL.tileFill;
    ctx.strokeStyle = COL.tileLine;
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
  }
  if (view.form) {
    const d = formDraw(conf.form, dir);
    path(ctx, d.base, x, y, true);
    ctx.fillStyle = COL.baseFill;
    ctx.fill();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = COL.baseLine;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = COL.edgeLine;
    ctx.lineWidth = 1.5;
    for (const line of d.lines) {
      path(ctx, line, x, y, false);
      ctx.stroke();
    }
    if (d.top) {
      path(ctx, d.top, x, y, true);
      ctx.strokeStyle = COL.formLine;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // The centre of the base: where the cluster fit puts a trunk or the feet.
    ctx.strokeStyle = COL.centre;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + d.centre.x - 5, y + d.centre.y);
    ctx.lineTo(x + d.centre.x + 5, y + d.centre.y);
    ctx.moveTo(x + d.centre.x, y + d.centre.y - 5);
    ctx.lineTo(x + d.centre.x, y + d.centre.y + 5);
    ctx.stroke();
  }
  ctx.restore();
}

/** Traces the masked area of cell (x, y): fill it with "evenodd". */
function traceMask(
  ctx: Ctx,
  x: number,
  y: number,
  conf: TileIsoConf,
  dir: string | undefined,
): boolean {
  const area = maskArea(conf, dir);
  if (!area) return false;
  if ("below" in area) {
    path(ctx, area.below, x, y, true);
  } else {
    ctx.beginPath();
    ctx.rect(x, y, TILE_ISO.cellW, TILE_ISO.cellH);
    area.outside.forEach((
      p,
      i,
    ) => (i ? ctx.lineTo(x + p.x, y + p.y) : ctx.moveTo(x + p.x, y + p.y)));
    ctx.closePath();
  }
  return true;
}

/** Shades the masked part of a cell, and outlines its border (guide only). */
function drawMaskShade(
  ctx: Ctx,
  x: number,
  y: number,
  conf: TileIsoConf,
  dir: string | undefined,
): void {
  if (!traceMask(ctx, x, y, conf, dir)) return;
  ctx.fillStyle = COL.maskFill;
  ctx.fill("evenodd");
  // The border only: the form's outline, or the bottom edge (the rest is off the cell).
  const area = maskArea(conf, dir)!;
  path(
    ctx,
    "below" in area ? area.below.slice(0, -2) : area.outside,
    x,
    y,
    !("below" in area),
  );
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = COL.maskLine;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Erases the masked part of cell (x, y) of `ctx` (what is exported). */
export function applyTileIsoMask(
  ctx: Ctx,
  x: number,
  y: number,
  conf: TileIsoConf | undefined,
  dir: string | undefined,
): void {
  if (!conf || conf.mask === "off") return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, TILE_ISO.cellW, TILE_ISO.cellH);
  ctx.clip();
  if (traceMask(ctx, x, y, conf, dir)) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "#000";
    ctx.fill("evenodd");
  }
  ctx.restore();
}

/** Pixel stats of the cell at (x, y) of a canvas (null: no pixel). */
export function cellPixelStats(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  x = 0,
  y = 0,
): PixelStats | null {
  const ctx = canvas.getContext("2d", { willReadFrequently: true }) as
    | Ctx
    | null;
  if (!ctx) return null;
  const img = ctx.getImageData(x, y, TILE_ISO.cellW, TILE_ISO.cellH);
  return pixelStats(img.data, img.width, img.height);
}
