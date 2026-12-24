import type {
  ExtractAction,
  TBaseMessage,
  THandlerAction,
  THandlerContext,
} from "@iso-game/protocol/index.ts";

// ────────────────────────────────────────────
// CONTEXT
// ────────────────────────────────────────────
export type TScreenHandlerContext = THandlerContext & {
  tag: "screen";
  worker: Worker;
};

// ────────────────────────────────────────────
// HELPER
// ────────────────────────────────────────────

// ────────────────────────────────────────────
// type of handler function for messages from the game worker
export type TScreenHandlerAction<TMsg extends TBaseMessage<string>> =
  THandlerAction<TMsg, TScreenHandlerContext>;

// ────────────────────────────────────────────
// helper to create a screen handler (main thread).
export function screenAction<TMsg extends TBaseMessage<string>>(
  action: ExtractAction<TMsg>,
  handler: TScreenHandlerAction<TMsg>,
): TScreenHandlerAction<TMsg> & { _action: typeof action } {
  return Object.assign(handler, { _action: action });
}
