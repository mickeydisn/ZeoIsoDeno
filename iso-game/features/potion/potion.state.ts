// The potions of the worker: the state (the player's list and the active potion) and where they are saved.
import type { Potion } from "@iso-game/core/types.ts";
import type { GameServices } from "@iso-game/runtime/services.ts";

/**
 * The player's potions in the worker (synced from the main thread by
 * `syncInventory`) and the potion use_potion drinks (set by `setActiveTool`).
 */
export class PotionState {
  inventory: Potion[] = [];
  private activePotionId: string | null = null;

  setActivePotionId(potionId: string | null): void {
    this.activePotionId = potionId;
  }

  getActivePotionId(): string | null {
    return this.activePotionId;
  }
}

// Where the worker saves potions: the browser database (IndexedDB,
// `ctx.services.db`). The feature calls these, not the database.

type PotionServices = Pick<GameServices, "db" | "state">;

/** Save a potion for the current player. */
export function storePotion(s: PotionServices, potion: Potion): Promise<void> {
  return s.db.savePotion(s.state.playerState.username, potion);
}

export function removeStoredPotion(
  s: PotionServices,
  potionId: string,
): Promise<void> {
  return s.db.deletePotion(potionId);
}
