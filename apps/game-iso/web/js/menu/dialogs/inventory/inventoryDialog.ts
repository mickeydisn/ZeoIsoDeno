/** The one inventory window: the potions and the items of the bag, in two tabs. */
import { screenState } from "../../../screen/screenState.ts";
import { el } from "../../head/dom.ts";
import { dialogs } from "../../dialog.ts";
import { openCraftDialog } from "../craftPotionDialog.ts";
import { buildPotionPane } from "../potion/potionPane.ts";
import { buildItemsPane } from "./itemsPane.ts";

export type InventoryTab = "potions" | "items";

/** Draws the items tab again when the bag changes while it is open. */
let refreshItems: (() => void) | null = null;
export const refreshInventoryDialog = () => refreshItems?.();

export async function openInventoryDialog(worker: Worker, tab: InventoryTab = "potions"): Promise<void> {
  const { head, body } = dialogs.setPanel("🎒 Inventory");
  const pane = el("div", { class: "inventory-pane" });
  body.appendChild(pane);

  const show = async (which: InventoryTab) => {
    buttons.forEach(([id, b]) => b.classList.toggle("is-primary", id === which));
    refreshItems = which === "items" ? () => pane.isConnected && buildItemsPane(pane, screenState.loot) : null;
    if (which === "items") return buildItemsPane(pane, screenState.loot);
    await buildPotionPane(pane, {
      worker,
      onCraft: async (potion) => {
        dialogs.close();
        await openCraftDialog(worker, potion);
      },
    });
  };

  const buttons = ([["potions", "🧪 Potions"], ["items", "📦 Items"]] as const).map(([id, text]) => {
    const b = el("button", { class: "dlg-btn", title: `Show the ${id}`, "data-inventory-tab": id }, text);
    b.addEventListener("click", () => show(id));
    head.appendChild(b);
    return [id, b] as const;
  });

  await show(tab);
  dialogs.open();
}
