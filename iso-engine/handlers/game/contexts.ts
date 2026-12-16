// ────────────────────────────────────────────
// ────────────────────────────────────────────

import {
  ExtractAction,
  TBaseMessage,
  THandlerAction,
  THandlerContext,
} from "@iso-game/etc/handlers/type.ts";
import { World } from "@iso-game/word.ts";
import { GameWorker } from "../../gameWorker.ts";
import type { ToolService } from "@iso-game/tools/toolService.ts";
import type { GameFeatures } from "@iso-game/features/index.ts";
import type { TEmit } from "@iso-game/protocol/toScreen.ts";

// ────────────────────────────────────────────
// CONTEXT
// ────────────────────────────────────────────
export type TGameHandlerContext = THandlerContext & {
  worker: Window & typeof globalThis;
  gameloop: GameWorker;
  world: World;
  tag: "game";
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
