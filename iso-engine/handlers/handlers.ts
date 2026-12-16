import {
  buildHandlerIndexes,
  IncomingMessages,
  IndexedHandlers,
} from "../etc/handlers/handlerCmd.ts";
import { MessageHandler } from "@iso-game/etc/handlers/messageHandler.ts";
import { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { gameHandlers } from "@iso-game/handlers/game/index.ts";
import type {
  ToScreen,
  ToScreenMsg,
  ToScreenName,
} from "@iso-game/protocol/toScreen.ts";

// The screen side (handlers for the events below) lives in the web app:
// apps/game-iso/web/js/screen/. Its messages are declared in
// protocol/toScreen.ts; the messages to the worker are typed by
// protocol/toWorker.ts from the list below.

export type TAnyGameHandlers = typeof gameHandlers[number];

// ────────────────────────────────────────────
// GAME HANDLERS
// ────────────────────────────────────────────

export const indexGameHandler = buildHandlerIndexes<
  TGameHandlerContext,
  typeof gameHandlers
>(gameHandlers);

export type TGameHandlerIndex = IndexedHandlers<
  TGameHandlerContext,
  typeof gameHandlers
>;
export type TGameIncomingMessages = IncomingMessages<TGameHandlerIndex>;

export class GameMessageHandler extends MessageHandler<
  TGameHandlerContext,
  TGameHandlerIndex,
  TGameIncomingMessages | ToScreenMsg
> {
  /** Send an event to the web app, typed by `protocol/toScreen.ts`. */
  emit<K extends ToScreenName>(name: K, payload: ToScreen[K]): void {
    this.send({ ...payload, action: name } as ToScreenMsg);
  }
}
