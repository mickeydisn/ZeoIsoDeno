import type { Potion } from "@iso-game/features/potion/potion.types.ts";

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
