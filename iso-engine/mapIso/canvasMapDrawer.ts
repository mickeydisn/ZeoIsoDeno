// Define a compatible canvas type for both Deno and browser
type Canvas = OffscreenCanvas;
type ImageType = HTMLImageElement;
type CanvasRenderingContext2D = OffscreenCanvasRenderingContext2D;

function createCanvas(width: number, height: number): Canvas {
  return new OffscreenCanvas(width, height) as Canvas;
}

import { Isomer } from "@iso-game/mapIso/utils/iso/isomer.ts";
import { TilesMatrixAvg } from "@iso-game/map/object/tilesMatrix.ts";
import { World } from "@iso-game/word.ts";
import { AssetLoaderOpti } from "@iso-game/mapIso/asset/assetLoaderOpti.ts";
import { IsometricProjector } from "@engine/iso/projector.ts";
import {
  DEFAULT_ISO_CONFIG,
  DrawContext,
  IsoConfig,
  IsoConfigOption,
} from "@iso-game/mapIso/render/type.ts";
import { drawTile } from "@iso-game/mapIso/render/drawTile.ts";
import { drawPlayer } from "@iso-game/mapIso/render/drawPlayer.ts";
import { SpriteQueue } from "@iso-game/mapIso/render/spriteQueue.ts";
import { _drawTileItem } from "@iso-game/mapIso/render/utils/drawTileUtils.ts";
import {
  drawHoverOverlay,
  drawHoverOverlayCurrent,
} from "@iso-game/mapIso/render/drawHoverOverlay.ts";
import type { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
} from "@iso-game/runtime/state/gameState.ts";
import { SpriteAnimator } from "@iso-game/mapIso/render/anim/spriteAnimator.ts";
import { PLAYER_ANIM_CONF } from "@iso-game/mapIso/render/anim/animConf.ts";

// --- Main Drawer Class ---
export class CanvasMapDrawers {
  _ctx: TGameHandlerContext;
  _drawCtx: DrawContext;
  private _sprites = new SpriteQueue();
  world: World;

  private tileCache: Map<string, OffscreenCanvas | ImageBitmap> = new Map();

  frameSubCount: number;
  frameCount: number;

  constructor(
    _ctx: TGameHandlerContext,
    width: number,
    height: number,
    conf: IsoConfigOption,
    assetLoadder: AssetLoaderOpti,
    canvas?: Canvas,
  ) {
    this._ctx = _ctx;
    this.world = _ctx.services.world;

    // Use mapGridSize instead of mapGridSize
    const drawConf: IsoConfig = {
      ...DEFAULT_ISO_CONFIG,
      ...conf,
      mapGridSize: conf.mapGridSize ||
        DEFAULT_ISO_CONFIG.mapGridSize,
    };

    const offScreenCanvas = canvas ? canvas : createCanvas(width, height);
    const canvasCtx = offScreenCanvas.getContext(
      "2d",
    ) as CanvasRenderingContext2D;

    const isomer = new Isomer(
      offScreenCanvas,
      drawConf.mapGridSize,
      drawConf.mapGridTileScale,
      drawConf.mapGridMod,
    );
    const isoProject = new IsometricProjector({
      originX: offScreenCanvas.width / 2,
      originY: offScreenCanvas.height / 2 +
        drawConf.mapGridSize * 16 * drawConf.mapGridTileScale,
      mapGridTileScale: drawConf.mapGridTileScale,
      mapGridMod: drawConf.mapGridMod,
    });

    const tilesMatrix = new TilesMatrixAvg(
      _ctx.services.map,
      drawConf.mapGridSize,
      0,
      0,
      drawConf.mapGridMod,
    );

    this.frameSubCount = 0;
    this.frameCount = 0;

    // -------------------------

    this._drawCtx = {
      handler: _ctx.handler,
      isomer: isomer,
      isoProject: isoProject,
      assetLoader: assetLoadder,
      canvasCtx: canvasCtx,

      conf: drawConf,
      gameState: _ctx.services.state,
      playerAnim: new SpriteAnimator(PLAYER_ANIM_CONF),
      tilesMatrix: tilesMatrix,

      frameCount: 0,
      currentDiplayBox: [],
      tools: _ctx.tools,
    } as DrawContext;

    console.log("=== GameContext- Init");
  }

  // --------------------------------------

  drawUpdate(
    centreX: number,
    centreY: number,
    offx: number = 0,
    offy: number = 0,
  ) {
    this._drawCtx.tilesMatrix.setOff(offx, offy);
    this._drawCtx.tilesMatrix.setCenter(centreX, centreY);
    // Use the maximum of 1 or the scaled modifier for isomer
    this._drawCtx.isomer.mapGridMod = Math.max(1, 1 / 8);
    this._drawCtx.isomer.setOffset(offx, offy);

    this._drawCtx.isoProject.updateConf({
      mapGridMod: Math.max(1, 1 / 8),
      offsetX: offx,
      offsetY: offy,
    });

    this._drawCtx.currentDiplayBox.length = 0;
    this.drawIso();
    this._ctx.emit("infoCardPositions", {
      cards: this._drawCtx.currentDiplayBox,
    });
  }

  drawIso() {
    const size = this._drawCtx.conf.mapGridSize;
    this._drawCtx.canvasCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Clear all temporary tile items after each render frame
    for (let x = 0; x < this._drawCtx.tilesMatrix.size; x++) {
      for (let y = 0; y < this._drawCtx.tilesMatrix.size; y++) {
        if (this._drawCtx.tilesMatrix.tiles[x]?.[y]) {
          this._drawCtx.tilesMatrix.tiles[x][y].clearTemporatyItem();
        }
      }
    }

    // Draw tiles: loop from 1 to size-1 to avoid boundary checks
    // when accessing neighbors (yy-1, xx-1) inside drawTile.
    //
    // Painter order by diagonal (x + y), back to front. For each diagonal:
    //  1. draw every tile ground (floor, borders, overlays)
    //  2. flush the sprites owned by those tiles (player, entities, items)
    // A sprite with a negative offset is owned by the front tile it
    // overlaps, so that tile's floor can no longer paint over it.
    const sprites = this._sprites;
    sprites.reset(size);
    const min = 1;
    const max = size - 2;
    for (let d = min * 2; d <= max * 2; d++) {
      const xStart = Math.max(min, d - max);
      const xEnd = Math.min(max, d - min);
      for (let x = xStart; x <= xEnd; x++) {
        const y = d - x;
        drawTile(this._drawCtx, x, y, sprites);
        if (x == size / 2 && y == size / 2) {
          drawPlayer(this._drawCtx, x, y, sprites);
        }
      }
      for (let x = xStart; x <= xEnd; x++) {
        const y = d - x;
        sprites.flush(size - x - 1, size - y - 1);
      }
    }

    // Draw grid overlay to show tile boundaries

    // this.drawGridOverlay();
    // this.drawHoverOverlay();
    // drawGridOverlay(this._drawCtx);
    drawHoverOverlay(this._drawCtx);
    // drawHoverOverlayCurrent(this._drawCtx);
  }
}
