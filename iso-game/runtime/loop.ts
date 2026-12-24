import { emitNews } from "@iso-game/protocol/toScreen.ts";
import type { GameTile } from "@iso-game/map/gameTile.ts";
import type { CanvasMapDrawers } from "@iso-game/render/canvasMapDrawer.ts";
import { tickPlayerClimb } from "@iso-game/handlers/game/handler/playerClimb.ts";
import { screenToWorldTile } from "@iso-game/handlers/game/handler/tileInput.ts";
import type { TEmit } from "@iso-game/protocol/toScreen.ts";
import { advanceClock } from "../features/clock/dayClock.ts";
import type { GameServices } from "./services.ts";
import { log } from "@iso-engine/core/log.ts";

/**
 * The frame loop: one `requestAnimationFrame` chain, a world tick and a
 * redraw every 4th frame, the FPS and the hovered tile sent to the screen.
 * It owns no game data: it reads `services` and the drawer when it runs.
 */
export class FrameLoop {
  private frameId = 0;
  private running = false;
  private lastFrameTime = performance.now();
  private frameTimes: number[] = [];
  private lastTick = performance.now();

  constructor(
    private services: GameServices,
    private emit: TEmit,
    /** The drawer is built after `init`, so the loop asks for it each frame. */
    private drawer: () => CanvasMapDrawers | undefined,
  ) {}

  start() {
    log.debug("GameWorker: # START #");
    this.running = true;
    this.lastTick = performance.now();
    this.frame();
  }

  stop() {
    log.debug("GameWorker: # STOP #");
    this.running = false;
  }

  private updateFPS() {
    const now = performance.now();
    this.frameTimes.push(now - this.lastFrameTime);
    this.lastFrameTime = now;
    if (this.frameTimes.length > 60) this.frameTimes.shift(); // last 60 frames
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) /
      this.frameTimes.length;
    this.emit("FPS", { fps: Math.round(1000 / avg) });
  }

  private frame() {
    if (!this.running) return;
    this.frameId = (this.frameId + 1) % 1024;
    if (this.frameId % 4 == 0) {
      this.updateFPS();

      const { world, state } = this.services;
      const now = performance.now();
      const { options } = this.services;
      if (options.dayClock) advanceClock(state, (now - this.lastTick) / 1000, this.emit);
      this.lastTick = now;
      world.hour = state.clockHour;
      world.tick();
      tickPlayerClimb(state);

      this.drawer()?.drawUpdate(
        state.playerState.x,
        state.playerState.y,
        (state.playerState.xf - state.playerState.x) / state.isoConf.mapGridMod,
        (state.playerState.yf - state.playerState.y) / state.isoConf.mapGridMod,
      );

      // The hovered tile, every ~16 ticks.
      if (this.frameId % 16 == 0) this.sendHoveredTileInfo();
      // where the player stands, when it changed: the page keeps it for the next visit
      if (options.pageNews && this.frameId % 16 == 0) this.sendPlayerAt();
    }
    requestAnimationFrame(this.frame.bind(this));
  }

  private sentAt = "";

  private sendPlayerAt() {
    const { x, y } = this.services.state.playerState;
    if (this.sentAt === `${x},${y}`) return;
    this.sentAt = `${x},${y}`;
    emitNews(this.emit, "playerAt", { x, y });
  }

  private sendHoveredTileInfo() {
    const at = screenToWorldTile(this.drawer()?._drawCtx, this.services.state);
    if (!at) return;
    const tile = this.services.map.getTileNoGen(at.x, at.y) as GameTile;
    this.emit("tileInfo", { tile: tile.toJsonInfo() });
  }
}
