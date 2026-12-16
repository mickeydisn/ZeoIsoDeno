import { gobalGameState } from "@iso-game/handlers/game/states/gameState.ts";

import { TBaseMessage } from "@iso-game/etc/handlers/type.ts";
import type { Potion } from "@iso-game/features/potion/potion.types.ts";
import {
  removeStoredPotion,
  storePotion,
} from "@iso-game/features/potion/potion.store.ts";
import {
  gameAction,
  TGameHandlerAction,
  TGameHandlerContext,
} from "@iso-game/handlers/game/contexts.ts";

// -------------------------------------
export interface EventSyncInventory extends TBaseMessage<"syncInventory"> {
  inventory: Potion[];
}
export const syncInventory: TGameHandlerAction<EventSyncInventory> = gameAction<
  EventSyncInventory
>("syncInventory", (data: EventSyncInventory, _ctx: TGameHandlerContext) => {
  // Sync the inventory from main thread into the worker's game state
  // so the use_potion tool can look up potions by ID.
  _ctx.tools.state("potion").inventory = data.inventory;
  console.log(
    `[syncInventory] Synced ${data.inventory.length} potions to worker state`,
  );
});

// -------------------------------------
export interface EventSavePotion extends TBaseMessage<"savePotion"> {
  potion: Potion;
}
export const savePotion: TGameHandlerAction<EventSavePotion> = gameAction<
  EventSavePotion
>("savePotion", async (data: EventSavePotion, _ctx: TGameHandlerContext) => {
  console.log(
    "[savePotion] Persisting potion:",
    data.potion.id,
    data.potion.name,
  );
  const state = _ctx.tools.state("potion");
  try {
    await storePotion(gobalGameState.playerState.username, data.potion);
    // Sync to local player state in worker
    const idx = state.inventory.findIndex(
      (p) => p.id === data.potion.id,
    );
    if (idx !== -1) {
      state.inventory[idx] = data.potion;
    } else {
      state.inventory.push(data.potion);
    }
    // Notify client that DB save is complete
    _ctx.emit("potionDBSynced", {
      potions: [...state.inventory],
    });
  } catch (err) {
    console.error("[savePotion] Error:", err);
    _ctx.emit("potionDBSynced", {
      error: String(err),
      potions: [...state.inventory],
    });
  }
});

// -------------------------------------
export interface EventDeletePotion extends TBaseMessage<"deletePotion"> {
  potionId: string;
}
export const deletePotion: TGameHandlerAction<EventDeletePotion> = gameAction<
  EventDeletePotion
>(
  "deletePotion",
  async (data: EventDeletePotion, _ctx: TGameHandlerContext) => {
    console.log("[deletePotion] Deleting potion:", data.potionId);
    const state = _ctx.tools.state("potion");
    try {
      await removeStoredPotion(data.potionId);
      const idx = state.inventory.findIndex(
        (p) => p.id === data.potionId,
      );
      if (idx !== -1) {
        state.inventory.splice(idx, 1);
      }
      _ctx.emit("potionDBSynced", {
        potions: [...state.inventory],
      });
    } catch (err) {
      console.error("[deletePotion] Error:", err);
      _ctx.emit("potionDBSynced", {
        error: String(err),
        potions: [...state.inventory],
      });
    }
  },
);

// -------------------------------------

export const potionHandlers = [
  syncInventory,
  savePotion,
  deletePotion,
] as const;
