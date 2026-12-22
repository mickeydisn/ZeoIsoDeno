import type { ExtractAction, TBaseMessage } from "@iso-game/core/bus/type.ts";
import type { TGameHandlerAction } from "@iso-game/handlers/game/contexts.ts";

/** Makes a game handler of the worker: the function and the action it answers. */
export function gameAction<TMsg extends TBaseMessage<string>>(
  action: ExtractAction<TMsg>,
  handler: TGameHandlerAction<TMsg>,
): TGameHandlerAction<TMsg> & { _action: typeof action } {
  return Object.assign(handler, { _action: action });
}
