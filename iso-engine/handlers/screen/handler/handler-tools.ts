import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import {
  screenAction,
  TScreenHandlerAction,
} from "@iso-game/handlers/screen/contexts.ts";

// -------------------------------------------------

export interface EventToolExecutedMsg extends TBaseMessage<"toolExecuted"> {
  toolId: string | null;
  success: boolean;
}
export const toolExecuted: TScreenHandlerAction<EventToolExecutedMsg> =
  screenAction<
    EventToolExecutedMsg
  >(
    "toolExecuted",
    async (data: EventToolExecutedMsg) => {
      // Potion persistence is done by the potion tool in the worker, which
      // sends potionDBSynced with the saved inventory.
      console.log(
        "[toolExecuted] Tool executed:",
        data.toolId,
        "success:",
        data.success,
      );
    },
  );
