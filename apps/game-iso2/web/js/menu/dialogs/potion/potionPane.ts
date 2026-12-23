/**
 * The potions of the inventory window, in two columns: the quick bar (left) and the backpack (right).
 * Tapping two potions swaps them; "Admin" adds edit / delete buttons and "Craft New".
 */
import type { Potion } from "@iso-game/protocol/index.ts";
import { screenState } from "../../../screen/screenState.ts";
import { el } from "../../head/dom.ts";
import { BAR_SLOTS } from "./potionBar.ts";
import { buildPotionRow } from "./potionRow.ts";
import { loadPotions, sendSavePotion, syncInventoryToWorker } from "./potionStore.ts";

export type PaneActions = { worker: Worker; onCraft: (potion?: Potion) => void };

export async function buildPotionPane(container: HTMLElement, { worker, onCraft }: PaneActions): Promise<void> {
  await loadPotions();
  let admin = false;
  let swapWith: HTMLElement | null = null;

  const adminBtn = el("button", { class: "dlg-btn", title: "Toggle admin mode (edit / delete / craft)", "aria-label": "Admin mode" }, "🔧 Admin");
  const craftBtn = el("button", { class: "dlg-btn is-primary potion-craft", title: "Craft a new potion" }, "🧪 Craft New Potion");
  const column = (title: string) => {
    const list = el("div", { class: "potion-list" });
    return { list, node: el("div", { class: "potion-column" }, el("div", { class: "dlg-label" }, title), list) };
  };
  const quick = column("⚡ Quick Bar");
  const back = column("📦 Backpack");

  const onTap = (row: HTMLElement) => {
    if (!swapWith) {
      swapWith = row;
      row.classList.add("is-selected");
      return;
    }
    const [a, b] = [Number(swapWith.dataset.index), Number(row.dataset.index)];
    swapWith.classList.remove("is-selected");
    const same = swapWith === row;
    swapWith = null;
    if (same) return;
    const all = screenState.inventory;
    [all[a], all[b]] = [all[b], all[a]];
    sendSavePotion(all[a], worker);
    sendSavePotion(all[b], worker);
    syncInventoryToWorker(worker);
    draw();
  };

  const fill = (list: HTMLElement, potions: Potion[], emptyText: string) => {
    list.innerHTML = "";
    for (const potion of potions) {
      const row = buildPotionRow(potion, screenState.inventory.indexOf(potion), admin, { worker, onEdit: onCraft });
      row.addEventListener("click", () => onTap(row));
      list.appendChild(row);
    }
    if (!potions.length) list.appendChild(el("div", { class: "dlg-empty" }, emptyText));
  };

  const draw = () => {
    const all = screenState.inventory;
    swapWith = null;
    const inBar = all.filter((p) => p.remainingUses > 0).slice(0, BAR_SLOTS);
    fill(quick.list, inBar, all.length ? "No potions in quick bar" : "No potions crafted yet.");
    fill(back.list, all.filter((p) => !inBar.includes(p)), all.length ? "All potions are in the quick bar" : "");
    craftBtn.style.display = admin ? "" : "none";
  };

  adminBtn.addEventListener("click", () => {
    admin = !admin;
    adminBtn.classList.toggle("is-primary", admin);
    adminBtn.textContent = admin ? "🔧 Admin ON" : "🔧 Admin";
    draw();
  });
  craftBtn.addEventListener("click", () => onCraft());

  container.replaceChildren(
    el("div", { class: "potion-toolbar" }, el("span", { class: "dlg-label" }, "tap two potions to swap"), adminBtn),
    el("div", { class: "potion-columns" }, quick.node, back.node),
    craftBtn,
  );
  draw();
}
