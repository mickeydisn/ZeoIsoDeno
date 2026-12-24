/**
 * The web app's side of the bus: one handler per event of
 * `@iso-game/protocol/toScreen.ts`. A missing handler is a type error below.
 */
import {
  buildHandlerIndexes,
  type IncomingMessages,
  type IndexedHandlers,
  MessageHandler,
  type ScreenHandlers,
  type ToScreenAll,
  type ToWorkerMsg,
} from "@iso-game/protocol/index.ts";
import type { TScreenHandlerContext } from "./contexts.ts";
import { initScreenHandler } from "./handler/index.ts";

export const screenHandlers = [
  ...initScreenHandler,
] as const;

export type TAnyScreenHandlers = typeof screenHandlers[number];

export const indexScreenHandler = buildHandlerIndexes<
  TScreenHandlerContext,
  typeof screenHandlers
>(screenHandlers);

// Every event of the protocol has its handler, with the protocol's payload.
const _implementsProtocol: ScreenHandlers<TScreenHandlerContext, keyof ToScreenAll> =
  indexScreenHandler;

export type TScreenHandlerIndex = IndexedHandlers<
  TScreenHandlerContext,
  typeof screenHandlers
>;
export type TScreenIncomingMessages = IncomingMessages<TScreenHandlerIndex>;

export class ScreenMessageHandler extends MessageHandler<
  TScreenHandlerContext,
  TScreenHandlerIndex,
  ToWorkerMsg
> {}
