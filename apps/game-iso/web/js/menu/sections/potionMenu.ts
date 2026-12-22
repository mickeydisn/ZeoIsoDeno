/**
 * The potion tab: craft, the inventory window, and the quick bar to use a potion.
 */
import { el } from "../head/dom.ts";
import type { MenuTab } from "../head/types.ts";
import { openCraftDialog } from "../dialogs/craftPotionDialog.ts";
import { openInventoryDialog } from "../dialogs/inventory/inventoryDialog.ts";
import { BAR_SLOTS, renderPotionBar } from "../dialogs/potion/potionBar.ts";

let gameWorker: Worker;

/** The quick bar, redrawn when the potions change. */
let barContainerEl: HTMLElement | null = null;

/** Called by the `potionDBSynced` handler. */
export async function refreshPotionSelect(): Promise<void> {
  if (barContainerEl) await renderPotionBar(barContainerEl, gameWorker, BAR_SLOTS);
}

/** A card of one big button. */
function card(text: string, title: string, onClick: () => unknown) {
  return (container: HTMLElement) => {
    const button = el("button", { class: "dlg-btn is-primary", title, "aria-label": title }, text);
    button.addEventListener("click", async () => {
      await onClick();
      await refreshPotionSelect();
    });
    container.appendChild(el("div", { class: "menu-card" }, button));
  };
}

function mountUsePotionCard(container: HTMLElement): void {
  barContainerEl = el("div", { id: "potion-quick-bar" });
  container.appendChild(el("div", { class: "menu-card" }, barContainerEl));
  renderPotionBar(barContainerEl, gameWorker, BAR_SLOTS);
}

export const potionMenuTab = (worker: Worker): MenuTab => {
  gameWorker = worker;

  return {
    id: "potion",
    icon: "🧪",
    label: "Potions",
    sub: [
      {
        id: "craft_potion",
        icon: "🔬",
        label: "Craft a potion",
        params: [{ id: "craft_card", type: "div", mount: card("Craft a potion", "Open the potion workshop", () => openCraftDialog(gameWorker)) }],
      },
      {
        id: "potion_list",
        icon: "📜",
        label: "Inventory",
        params: [{ id: "inventory_card", type: "div", mount: card("Open inventory", "Open potions and items", () => openInventoryDialog(gameWorker)) }],
      },
      {
        id: "use_potion",
        icon: "🧪",
        label: "Use a potion",
        params: [{ id: "use_card", type: "div", mount: mountUsePotionCard }],
      },
    ],
  };
};
