// deno-lint-ignore-file no-explicit-any
/** */

import {
  ExtractAction,
  THandlerAction,
  THandlerContext,
} from "@iso-game/core/bus/type.ts";

// ─── Helper types ───────────────────────────────────────────────────────────

/** Extract the TMsg type from a handler function */
type ExtractMsg<T> = T extends THandlerAction<infer TMsg, any> ? TMsg : never;

/** Extract the action string from a handler function */
type ExtractActionFromHandler<T> = T extends THandlerAction<infer TMsg, any>
  ? ExtractAction<TMsg>
  : never;

// ─── Generic IndexedHandlers by Ctx ──────────────────────────────────────────

export type IndexedHandlers<
  TCtx extends THandlerContext,
  THandlers extends readonly THandlerAction<any, TCtx>[] =
    readonly THandlerAction<any, TCtx>[],
> = {
  [H in THandlers[number] as ExtractActionFromHandler<H>]: H;
};

// ─── Factory ─────────────────────────────────────────────────────────────────

export function buildHandlerIndexes<
  TCtx extends THandlerContext,
  THandlers extends readonly THandlerAction<any, TCtx>[],
>(
  handlers: THandlers,
): IndexedHandlers<TCtx, THandlers> {
  const index = {} as Record<string, THandlerAction<any, TCtx>>;

  for (const handler of handlers) {
    const action = (handler as any)._action as string;
    index[action] = handler;
  }

  return index as unknown as IndexedHandlers<TCtx, THandlers>;
}

// Union of all TMsg types from the index
export type IncomingMessages<TIndex extends IndexedHandlers<any>> = ExtractMsg<
  TIndex[keyof TIndex]
>;
