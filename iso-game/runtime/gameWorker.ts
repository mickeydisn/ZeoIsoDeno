import { emitNews } from "@iso-game/protocol/toScreen.ts";
import type { CanvasMapDrawers } from "@iso-game/render/canvasMapDrawer.ts";
import type { AssetLoaderOpti } from "@iso-game/render/asset/assetLoaderOpti.ts";
import {
  GameMessageHandler,
  indexGameHandler,
} from "@iso-game/handlers/handlers.ts";
import type {
  GameLoop,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import {
  createServices,
  type GameServices,
  servicesOptionsFromSearch,
} from "./services.ts";
import { FrameLoop } from "./loop.ts";
import { ToolService } from "@iso-game/tools/toolService.ts";
import { FEATURES } from "@iso-game/features/index.ts";

/**
 * The worker entry: builds the services, the tools and the message handler,
 * and hands the frame loop (`loop.ts`) to the handlers as `ctx.gameloop`.
 */
export class GameWorker implements GameLoop {
  public services: GameServices = createServices(
    servicesOptionsFromSearch(self.location?.search ?? ""),
  );
  public gameHandler: GameMessageHandler;

  public assetLoader!: AssetLoaderOpti;
  public canvasMap!: OffscreenCanvas;
  public canvasMapDrawer!: CanvasMapDrawers;

  private loop: FrameLoop;

  constructor() {
    const emit: TGameHandlerContext["emit"] = (name, payload) =>
      this.gameHandler.emit(name, payload);
    this.loop = new FrameLoop(this.services, emit, () => this.canvasMapDrawer);
    const gameContext: Omit<TGameHandlerContext, "handler"> = {
      worker: self,
      gameloop: this,
      tag: "game",
      services: this.services,
      tools: new ToolService(FEATURES),
      emit,
    };
    this.gameHandler = new GameMessageHandler(gameContext, indexGameHandler);
    self.onmessage = (e) => this.gameHandler.handleIncoming(e.data);
    // An error of a handler or of the loop: the page shows it instead of a frozen map.
    const report = (reason: unknown) => {
      if (this.services.options.pageNews) emitNews(emit, "gameError", { message: reason instanceof Error ? reason.message : String(reason) });
    };
    self.addEventListener("unhandledrejection", (e) => report((e as PromiseRejectionEvent).reason));
    self.addEventListener("error", (e) => report((e as ErrorEvent).message));
  }

  startLoop() {
    this.loop.start();
  }

  stopLoop() {
    this.loop.stop();
  }
}

new GameWorker();
