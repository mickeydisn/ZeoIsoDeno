import { World } from "@iso-game/word.ts";
import { CanvasMapDrawers } from "@iso-game/mapIso/canvasMapDrawer.ts";
import { AssetLoaderOpti } from "@iso-game/mapIso/asset/assetLoaderOpti.ts";
import { gobalGameState } from "@iso-game/handlers/game/states/gameState.ts";
import { FactoryMap } from "@iso-game/map/factory/factoryMap.ts";
import { tickPlayerClimb } from "@iso-game/handlers/game/handler/playerClimb.ts";

import {
  GameMessageHandler,
  indexGameHandler,
} from "@iso-game/handlers/handlers.ts";
import { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { ToolState } from "@iso-game/handlers/game/states/toolState.ts";
import { TOOL_ACTION_REGISTRY } from "@iso-game/tools/register.ts";

export class GameWorker {
  public world = new World();
  public gameHandler: GameMessageHandler;
  // public renderHandler: RenderMessageHandler

  public assetLoader!: AssetLoaderOpti;
  public canvasMap!: OffscreenCanvas;
  public canvasMapDrawer!: CanvasMapDrawers;

  framId: number = 0;
  private _shouldRun = false;

  constructor() {
    const gameContext: Omit<TGameHandlerContext, "handler"> = {
      worker: self,
      world: this.world,
      gameloop: this,
      tag: "game",
      toolState: new ToolState(TOOL_ACTION_REGISTRY), // Initialize ToolState here
      emit: (name, payload) => this.gameHandler.emit(name, payload),
    };
    this.gameHandler = new GameMessageHandler(gameContext, indexGameHandler);
    // this.renderHandler =
    // createHander(self, this.canvasMap)
    self.onmessage = (e) => {
      return this.gameHandler.handleIncoming(e.data); // || this.renderHandler.handleIncoming(e.data)
    };
  }

  // ============================================================================
  // == LOOP
  // ============================================================================

  // ----------------------------------------------------------------------------
  // FPS
  lastFrameTime = performance.now();
  frameTimes: number[] = [];

  updateFPS() {
    const now = performance.now();
    const delta = now - this.lastFrameTime;
    this.lastFrameTime = now;

    this.frameTimes.push(delta);
    if (this.frameTimes.length > 60) this.frameTimes.shift(); // Keep last 60 frames

    const avgFrameTime = this.frameTimes.reduce((a, b) => a + b, 0) /
      this.frameTimes.length;
    const fps = Math.round(1000 / avgFrameTime);
    this.gameHandler.emit("FPS", { fps: fps });
  }

  startLoop() {
    console.log("GameWorker: # START #");
    this._shouldRun = true;
    this.updateFram();
  }

  stopLoop() {
    console.log("GameWorker: # STOP #");
    this._shouldRun = false;
  }

  // 🌟 Read Matrix & Update Grid Efficiently
  updateFram() {
    if (!this._shouldRun) {
      return;
    }
    this.framId = (this.framId + 1) % 1024;
    if (this.framId % 4 == 0) {
      this.updateFPS();
      // console.log("Draw");

      this.world.tick();
      tickPlayerClimb(gobalGameState);

      this.canvasMapDrawer.drawUpdate(
        gobalGameState.playerState.x,
        gobalGameState.playerState.y,
        (gobalGameState.playerState.xf - gobalGameState.playerState.x) /
          gobalGameState.isoConf.mapGridMod,
        (gobalGameState.playerState.yf - gobalGameState.playerState.y) /
          gobalGameState.isoConf.mapGridMod,
      );

      // Periodically send tile info for the hovered cell (every ~16 ticks)
      if (this.framId % 16 == 0) {
        this.sendHoveredTileInfo();
      }
    }
    requestAnimationFrame(this.updateFram.bind(this));
    // setTimeout(this.updateFram.bind(this), 1);
  }

  private sendHoveredTileInfo() {
    const drawCtx = this.canvasMapDrawer?._drawCtx;
    if (!drawCtx?.tilesMatrix) return;

    const x = gobalGameState.playerUIState.mouseWorldX +
      gobalGameState.playerState.x -
      drawCtx.tilesMatrix.size / 2;
    const y = gobalGameState.playerUIState.mouseWorldY +
      gobalGameState.playerState.y -
      drawCtx.tilesMatrix.size / 2;

    const tile = FactoryMap.getInstance().getTileNoGen(x, y);
    this.gameHandler.emit("tileInfo", { tile: tile.toJsonInfo() });
  }
}

// ============================================================================
// ============================================================================

new GameWorker();

// ============================================================================
// ============================================================================
