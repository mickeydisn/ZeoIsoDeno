// Where the worker saves potions: the browser database (mapDB, IndexedDB).
// The feature calls these, not mapDB.
import type { Potion } from "@iso-game/features/potion/potion.types.ts";
import { mapDB } from "@iso-game/map/persistence/db/mapWebDatabase.ts";

export function storePotion(username: string, potion: Potion): Promise<void> {
  return mapDB.savePotion(username, potion);
}

export function removeStoredPotion(potionId: string): Promise<void> {
  return mapDB.deletePotion(potionId);
}
