import {
  buildHandlerIndexes,
  buildHandlerRegistry,
  buildMsgMap,
  IncomingMessages,
  IndexedHandlers,
} from "../etc/handlers/handlerCmd.ts";
import { MessageHandler } from "@iso-game/etc/handlers/messageHandler.ts";
import { TGameHandlerContext } from "@iso-game/handlers/game/contexts.ts";
import { TScreenHandlerContext } from "@iso-game/handlers/screen/contexts.ts";
import { gameHandlers } from "@iso-game/handlers/game/index.ts";
import { screenHandlers } from "@iso-game/handlers/screen/index.ts";

// ────────────────────────────────────────────

// ────────────────────────────────────────────
// ────────────────────────────────────────────

export type TAnyGameHandlers = typeof gameHandlers[number];
export type TAnyScreenHandlers = typeof screenHandlers[number];

// ────────────────────────────────────────────
// GAME HANDLERS
// ────────────────────────────────────────────

export const indexGameHandler = buildHandlerIndexes<
  TGameHandlerContext,
  typeof gameHandlers
>(gameHandlers);

const GAME_HANDLER_REGISTRY = buildHandlerRegistry(gameHandlers);
export const msgToWorker = buildMsgMap(GAME_HANDLER_REGISTRY);

export type TGameHandlerIndex = IndexedHandlers<
  TGameHandlerContext,
  typeof gameHandlers
>;
export type TGameIncomingMessages = IncomingMessages<TGameHandlerIndex>;

export class GameMessageHandler extends MessageHandler<
  TGameHandlerContext,
  TGameHandlerIndex,
  TGameIncomingMessages | TScreenIncomingMessages
> {}

// ────────────────────────────────────────────
// SCREEN HANDLERS
// ────────────────────────────────────────────

export const indexScreenHandler = buildHandlerIndexes<
  TScreenHandlerContext,
  typeof screenHandlers
>(screenHandlers);

const SCREEN_HANDLER_REGISTRY = buildHandlerRegistry(screenHandlers);
export const msgToScreen = buildMsgMap(SCREEN_HANDLER_REGISTRY);

export type TScreenHandlerIndex = IndexedHandlers<
  TScreenHandlerContext,
  typeof screenHandlers
>;
export type TScreenIncomingMessages = IncomingMessages<TScreenHandlerIndex>;

export class ScreenMessageHandler extends MessageHandler<
  TScreenHandlerContext,
  TScreenHandlerIndex,
  TGameIncomingMessages | TScreenIncomingMessages
> {}
