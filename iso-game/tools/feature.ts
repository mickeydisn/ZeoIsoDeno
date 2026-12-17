// deno-lint-ignore-file no-explicit-any
// A feature = its tools + its worker message handlers + its state slice,
// declared once in `features/<id>/<id>.feature.ts` and listed once in
// `features/index.ts`. The tool list, the handler list, the message types
// (`msgToWorker.*`) and `ctx.tools.state(id)` all derive from that list.

import type {
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";
import type { AnyTool } from "@iso-game/tools/type.ts";

/** A worker message handler made with `gameAction` (it carries `_action`). */
export type AnyGameHandler = TGameHandlerAction<any>;

/**
 * Tool lists are typed `readonly AnyTool[]` (`<id>.tools.ts`): a tool's type
 * needs `ctx`, whose `tools.state(id)` type comes from the feature list, so
 * an inferred tool list would make the feature list refer to itself.
 */
export type Feature<
  TId extends string = string,
  THandlers extends readonly AnyGameHandler[] = readonly AnyGameHandler[],
  TState = unknown,
> = {
  id: TId;
  tools?: readonly AnyTool[];
  handlers?: THandlers;
  /** The feature's state slice, created once by the ToolService. */
  state?: () => TState;
  /**
   * Runs before the active tool on every tile click. Return `true` when the
   * feature used the click: the tool does not run, no `toolExecuted`.
   * Annotate its parameters and return type (same reason as the tools).
   */
  beforeClick?: (
    tile: { x: number; y: number },
    ctx: TGameHandlerContext,
  ) => boolean;
};

export type AnyFeature = Feature<string, readonly any[], any>;

/** Declare a feature. Keeps the literal id and handler types. */
export function defineFeature<
  const TId extends string,
  const THandlers extends readonly AnyGameHandler[] = readonly [],
  TState = undefined,
>(
  f: Feature<TId, THandlers, TState>,
): Feature<TId, THandlers, TState> {
  return f;
}

// ─── Types derived from a feature list ──────────────────────────────────────

/** Union of the handlers of every feature in the list. */
export type FeatureHandler<TFeatures extends readonly AnyFeature[]> =
  TFeatures[number] extends infer F
    ? F extends { handlers?: infer H extends readonly unknown[] } ? H[number]
    : never
    : never;

/** `{ [feature id]: its state }`, for the features that have a state. */
export type FeatureStates<TFeatures extends readonly AnyFeature[]> = {
  [F in TFeatures[number] as F extends { state?: () => infer S }
    ? (undefined extends S ? never : F["id"])
    : never]: F extends { state?: () => infer S } ? S : never;
};

/**
 * Merge a feature list: every handler, in list order, typed as the union of
 * the features' handlers (so `msgToWorker.*` stays typed).
 * Throws on a duplicate feature id or a duplicate handler action (a second
 * handler would silently replace the first in the index). The tools are
 * indexed by the ToolService, which refuses duplicate keys.
 */
export function mergeFeatures<const TFeatures extends readonly AnyFeature[]>(
  features: TFeatures,
): {
  handlers: readonly FeatureHandler<TFeatures>[];
} {
  const ids = new Set<string>();
  const actions = new Set<string>();
  const handlers: AnyGameHandler[] = [];
  for (const f of features) {
    if (ids.has(f.id)) throw new Error(`duplicate feature id "${f.id}"`);
    ids.add(f.id);
    for (const h of f.handlers ?? []) {
      const action = (h as { _action?: string })._action ?? "";
      if (actions.has(action)) {
        throw new Error(`feature "${f.id}": duplicate handler "${action}"`);
      }
      actions.add(action);
      handlers.push(h);
    }
  }
  return {
    handlers: handlers as unknown as readonly FeatureHandler<TFeatures>[],
  };
}
