/** The potions of the page: read them, and tell the worker (which saves them in IndexedDB). */
import { loadLocalPotions, msgToWorker, type Potion } from "@iso-game/protocol/index.ts";
import { screenState } from "../../../screen/screenState.ts";
import { sanitizePotionConfig } from "../dialogHelpers.ts";

export const sendSavePotion = (potion: Potion, worker: Worker) => worker.postMessage(msgToWorker.savePotion({ potion }));

export const sendDeletePotion = (potionId: string, worker: Worker) => worker.postMessage(msgToWorker.deletePotion({ potionId }));

/** So that use_potion finds the potions by id. */
export const syncInventoryToWorker = (worker: Worker) => worker.postMessage(msgToWorker.syncInventory({ inventory: screenState.inventory }));

export async function loadPotions(): Promise<Potion[]> {
  if (screenState.inventory.length === 0) {
    try {
      screenState.inventory = (await loadLocalPotions(screenState.username)).map(sanitizePotionConfig);
    } catch { /* no local database: no potion */ }
  }
  return screenState.inventory;
}

export const usesText = (n: number) => `${n} use${n !== 1 ? "s" : ""}`;
