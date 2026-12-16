/**
 * Potion Menu Tab definition.
 *
 * Three sub-tools:
 *   - Craft Potion  (opens craft dialog)
 *   - Potion List   (opens inventory grid with reorder)
 *   - Use Potion    (horizontal potion bar + inventory open button)
 *
 * Dialogs extracted to ../dialogs/.
 */

import { MenuTab } from "../headMenu.ts";
import { gobalGameState } from "../../../../../../iso-engine/handlers/game/states/gameState.ts";

import { openCraftDialog } from "../dialogs/craftPotionDialog.ts";
import {
  openPotionListDialog,
  renderPotionBar,
} from "../dialogs/potionListDialog.ts";

// How many potions to show in the quick-bar
const BAR_SLOTS = 6;

// ============================================================================
// MODULE STATE
// ============================================================================

let gameWorker: Worker;

/** Container for the quick-bar so we can re-render on inventory change */
let barContainerEl: HTMLElement | null = null;

// ============================================================================
// REFRESH – called externally by potionDBSynced handler (mainMessage.ts)
// ============================================================================

export async function refreshPotionSelect(): Promise<void> {
  if (barContainerEl) {
    await renderPotionBar(barContainerEl, gameWorker, BAR_SLOTS);
  }
}

// ============================================================================
// CARD MOUNT FUNCTIONS
// ============================================================================

function mountCraftCard(container: HTMLElement): void {
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px;padding:8px;color:#fff;font-family:monospace;">
      <strong style="font-size:1rem;">Craft Potion</strong>
      <button id="btn-open-craft" style="padding:8px 16px;border:none;border-radius:4px;background:#4a7;color:#fff;cursor:pointer;font-weight:bold;align-self:flex-start;">Open Craft Dialog</button>
    </div>
  `;
  container.querySelector("#btn-open-craft")?.addEventListener(
    "click",
    async () => {
      await openCraftDialog(gameWorker);
      await refreshPotionSelect();
    },
  );
}

function mountInventoryCard(container: HTMLElement): void {
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px;padding:8px;color:#fff;font-family:monospace;">
      <strong style="font-size:1rem;">Potion Inventory</strong>
      <button id="btn-open-list" style="padding:8px 16px;border:none;border-radius:4px;background:#57a;color:#fff;cursor:pointer;font-weight:bold;align-self:flex-start;">Open Inventory</button>
    </div>
  `;
  container.querySelector("#btn-open-list")?.addEventListener(
    "click",
    async () => {
      await openPotionListDialog(gameWorker);
      await refreshPotionSelect();
    },
  );
}

// ============================================================================
// USE POTION – Visual inventory bar
// ============================================================================

function mountUsePotionCard(container: HTMLElement): void {
  // Main wrapper
  const wrapper = document.createElement("div");
  wrapper.style.cssText =
    "display:flex;flex-direction:column;gap:6px;padding:4px 8px;color:#fff;font-family:monospace;";

  // Quick-bar row
  barContainerEl = document.createElement("div");
  barContainerEl.id = "potion-quick-bar";
  barContainerEl.style.cssText =
    "display:flex;flex-direction:row;gap:6px;min-height:48px;align-items:stretch;";
  wrapper.appendChild(barContainerEl);

  container.appendChild(wrapper);

  // Initial render
  renderPotionBar(barContainerEl, gameWorker, BAR_SLOTS);
}

// ============================================================================
// MENU TAB FACTORY
// ============================================================================

export const potionMenuTab = (_gameWorker: Worker) => {
  gameWorker = _gameWorker;

  const sub = [
    {
      id: "craft_potion",
      icon: "🔬",
      params: [
        { id: "craft_card", type: "div" as const, mount: mountCraftCard },
      ],
    },
    {
      id: "potion_list",
      icon: "📜",
      params: [
        {
          id: "inventory_card",
          type: "div" as const,
          mount: mountInventoryCard,
        },
      ],
    },
    {
      id: "use_potion",
      icon: "🧪",
      params: [
        { id: "use_card", type: "div" as const, mount: mountUsePotionCard },
      ],
    },
  ];

  return {
    id: "potion",
    icon: "🧪",
    sub,
  } as MenuTab;
};
