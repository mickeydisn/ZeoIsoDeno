// Where the worker saves potions: the browser database (IndexedDB,
// `ctx.services.db`). The feature calls these, not the database.
import type { Potion } from "@iso-game/features/potion/potion.types.ts";
import type { GameServices } from "@iso-game/runtime/services.ts";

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
