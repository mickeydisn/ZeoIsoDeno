/** The things of the inventory window: what the boxes of the map have put in the bag. */
import type { Inventory } from "@iso-game/protocol/index.ts";
import { el } from "../../head/dom.ts";

export function buildItemsPane(container: HTMLElement, loot: Inventory): void {
  const grid = el("div", { class: "bag-grid" });
  for (const slot of loot.slots) {
    const title = `${slot.id} × ${slot.n}`;
    grid.appendChild(el("div", { class: "bag-slot", title }, el("span", { class: "bag-slot-name" }, slot.id), el("strong", {}, `× ${slot.n}`)));
  }
  container.replaceChildren(
    el("div", { class: "dlg-label" }, `${loot.slots.length} / ${loot.size} slots used`),
    loot.slots.length ? grid : el("div", { class: "dlg-empty" }, "Rien pour l'instant. Ouvre un panneau de la carte et prends ce qu'il contient."),
  );
}
