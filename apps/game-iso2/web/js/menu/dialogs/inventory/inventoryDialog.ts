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
  const { head, body } = dialogs.setPanel("Sac");
  const pane = el("div", { class: "inventory-pane" });
  body.appendChild(pane);

  const show = async (which: InventoryTab) => {
    buttons.forEach(([id, b]) => b.classList.toggle("is-primary", id === which));
    // each tab draws into its own box: the potions, read from the database, may arrive after another tab was chosen
    const view = el("div", {});
    pane.replaceChildren(view);
    refreshItems = which === "items" ? () => view.isConnected && buildItemsPane(view, screenState.loot) : null;
    if (which === "items") return buildItemsPane(view, screenState.loot);
    await buildPotionPane(view, {
      worker,
      onCraft: async (potion) => {
        dialogs.close();
        await openCraftDialog(worker, potion);
      },
    });
  };

  const buttons = ([["potions", "Potions"], ["items", "Objets"]] as const).map(([id, text]) => {
    const b = el("button", { class: "dlg-btn", title: `Voir : ${text.toLowerCase()}`, "data-inventory-tab": id }, text);
    b.addEventListener("click", () => show(id));
    head.appendChild(b);
    return [id, b] as const;
  });

  await show(tab);
  dialogs.open();
}
