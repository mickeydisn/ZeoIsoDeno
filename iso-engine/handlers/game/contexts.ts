// ────────────────────────────────────────────
// ────────────────────────────────────────────

import {
  ExtractAction,
  TBaseMessage,
  THandlerAction,
  THandlerContext,
} from "@iso-game/etc/handlers/type.ts";
import type { ToolService } from "@iso-game/tools/toolService.ts";
import type { GameFeatures } from "@iso-game/features/index.ts";
import type { TEmit } from "@iso-game/protocol/toScreen.ts";
import type { GameServices } from "@iso-game/runtime/services.ts";
import type { AssetLoaderOpti } from "@iso-game/mapIso/asset/assetLoaderOpti.ts";
import type { CanvasMapDrawers } from "@iso-game/mapIso/canvasMapDrawer.ts";

// ────────────────────────────────────────────
// LOOP
// ────────────────────────────────────────────
/**
 * What handlers use from the worker's frame loop. `GameWorker` implements
 * it; the context names this interface, not `GameWorker`, so `contexts.ts`
 * does not import `gameWorker.ts` (no import cycle).
 */
export interface GameLoop {
  assetLoader: AssetLoaderOpti;
  canvasMap: OffscreenCanvas;
  canvasMapDrawer: CanvasMapDrawers;
  startLoop(): void;
  stopLoop(): void;
}

// ────────────────────────────────────────────
// CONTEXT
// ────────────────────────────────────────────
export type TGameHandlerContext = THandlerContext & {
  worker: Window & typeof globalThis;
  gameloop: GameLoop;
  tag: "game";
  /** Map, actions, save queue, database, world, game state: runtime/services.ts. */
  services: GameServices;
  /** The one tool registry: active tool, click pipeline, feature states. */
  tools: ToolService<GameFeatures>;
  /** Send an event to the web app, typed by `protocol/toScreen.ts`. */
  emit: TEmit;
};

// ────────────────────────────────────────────
// HELPER
// ────────────────────────────────────────────

// ────────────────────────────────────────────
// type of handler function for game messages in game worker context
export type TGameHandlerAction<TMsg extends TBaseMessage<string>> =
  THandlerAction<TMsg, TGameHandlerContext>;

// ────────────────────────────────────────────
// helper to create game handler in the context of the game worker.
export function gameAction<TMsg extends TBaseMessage<string>>(
  action: ExtractAction<TMsg>,
  handler: TGameHandlerAction<TMsg>,
): TGameHandlerAction<TMsg> & { _action: typeof action } {
  return Object.assign(handler, { _action: action });
}
