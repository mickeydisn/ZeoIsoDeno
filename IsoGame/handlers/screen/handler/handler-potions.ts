import { TBaseMessage } from "@iso-game/etc/handlers/types/type.ts";
import {
  screenAction,
  TScreenHandlerAction,
} from "@iso-game/handlers/screen/contexts.ts";
import { gobalGameState } from "../../game/states/gameState.ts";

import type { Potion } from "../../game/states/gameState.ts";

// ----

// -------------------------------------------------

export interface EventPotionDBSynced extends TBaseMessage<"potionDBSynced"> {
  action: "potionDBSynced";
  potions: Potion[];
  error?: string;
}
export const potionDBSynced: TScreenHandlerAction<EventPotionDBSynced> =
  screenAction<
    EventPotionDBSynced
  >(
    "potionDBSynced",
    async (data: EventPotionDBSynced) => {
      // Update local inventory to match DB (server truth)
      gobalGameState.playerState.inventory = data.potions;
      // Refresh the potion select dropdown UI
      const { refreshPotionSelect } = await import(
        "@iso-web/js/menu/sections/potionMenu.ts"
      );
      await refreshPotionSelect();
    },
  );

// -------------------------------------------------
