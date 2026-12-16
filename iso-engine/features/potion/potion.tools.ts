import { defineTool, type AnyTool } from "@iso-game/tools/type.ts";
import { gobalGameState } from "@iso-game/handlers/game/states/gameState.ts";
import { TilesActions } from "@iso-game/map/action/tilesActions.ts";
import { storePotion } from "@iso-game/features/potion/potion.store.ts";

/**
 * Use Potion Tool
 * Runs the active potion's action chain at the clicked tile, saves the potion
 * and sends `potionDBSynced`.
 * The active potion is set by `setActiveTool`; the inventory is synced from
 * the main thread (`ctx.tools.state("potion")`).
 */
export const usePotionTool = defineTool({
  key: "use_potion",
  name: "Use Potion",
  icon: "🧪",
  category: "structure",
  async execute({ x, y }, ctx) {
    const potionState = ctx.tools.state("potion");
    const potionId = potionState.getActivePotionId();
    if (!potionId) {
      return { ok: false, reason: "No active potion set" };
    }

    const inventory = potionState.inventory;
    const idx = inventory.findIndex((p) => p.id === potionId);
    if (idx === -1) {
      potionState.setActivePotionId(null);
      console.warn(
        `Potion with id ${potionId} not found in inventory. Clearing active potion.`,
        inventory,
      );
      return { ok: false, reason: "Potion not found in inventory" };
    }

    const potion = inventory[idx];
    if (potion.remainingUses <= 0) {
      inventory.splice(idx, 1);
      potionState.setActivePotionId(null);
      return { ok: false, reason: "Potion has no remaining uses" };
    }

    potion.remainingUses -= 1;
    // Build action configs injecting x,y
    const confs = potion.actions.map((entry) => ({
      func: entry.func,
      x,
      y,
      ...entry.config,
    }));
    TilesActions.getInstance().doActions(confs);

    // Keep the potion in the inventory even at 0 uses: the UI hides
    // 0-use potions from the select.
    await storePotion(gobalGameState.playerState.username, potion);
    ctx.emit("potionDBSynced", {
      potions: [...potionState.inventory],
    });
    return { ok: true };
  },
});

/** The feature's tools (typed: see `Feature` in tools/feature.ts). */
export const potionTools: readonly AnyTool[] = [
  usePotionTool,
];
