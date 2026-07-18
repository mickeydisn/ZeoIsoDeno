import { TBaseMessage } from "@iso-game/etc/handlers/types/type.ts";
import {
  screenAction,
  TScreenHandlerAction,
} from "@iso-game/handlers/screen/contexts.ts";

// -------------------------------------------------

export interface EventToolExecutedMsg extends TBaseMessage<"toolExecuted"> {
  toolId: string | null;
  success: boolean;
  potionResult?: {
    success: boolean;
    potionId: string;
    remainingUses: number;
    reason?: string;
  };
}
export const toolExecuted: TScreenHandlerAction<EventToolExecutedMsg> =
  screenAction<
    EventToolExecutedMsg
  >(
    "toolExecuted",
    async (data: EventToolExecutedMsg) => {
      // DB persistence is now handled by the worker in toolClick handler.
      // The worker sends back potionDBSynced with authoritative inventory after save.
      // This handler only logs non-potion tool executions.
      if (!data.potionResult) {
        console.log(
          "[toolExecuted] Tool executed:",
          data.toolId,
          "success:",
          data.success,
        );
      }
    },
  );
