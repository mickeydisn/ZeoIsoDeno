import type { ToScreenMsgOf } from "@iso-game/protocol/index.ts";
import { screenAction, TScreenHandlerAction } from "../contexts.ts";
import { screenState } from "../screenState.ts";

// ----

// -------------------------------------------------

export type EventPotionDBSynced = ToScreenMsgOf<"potionDBSynced">;
export const potionDBSynced: TScreenHandlerAction<EventPotionDBSynced> =
  screenAction<
    EventPotionDBSynced
  >(
    "potionDBSynced",
    async (data: EventPotionDBSynced) => {
      // Update local inventory to match DB (server truth)
      screenState.inventory = data.potions;
      // Refresh the potion select dropdown UI
      const { refreshPotionSelect } = await import(
        "@game-page/js/menu/sections/potionMenu.ts"
      );
      await refreshPotionSelect();
    },
  );

// -------------------------------------------------
