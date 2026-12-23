/**
 * Main-thread copy of the player data the menu shows. The worker owns the
 * real state; `potionDBSynced` refreshes this copy.
 */
import { DEFAULT_USERNAME, type Potion } from "@iso-game/protocol/index.ts";

export const screenState = {
  username: DEFAULT_USERNAME,
  inventory: [] as Potion[],
};
