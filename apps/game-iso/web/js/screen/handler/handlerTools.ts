import type { ToScreenMsgOf } from "@iso-game/protocol/index.ts";
import { screenAction, TScreenHandlerAction } from "../contexts.ts";

// -------------------------------------------------

export type EventToolExecutedMsg = ToScreenMsgOf<"toolExecuted">;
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
