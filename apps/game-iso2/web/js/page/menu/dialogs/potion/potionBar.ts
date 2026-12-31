/** The quick bar: the first potions that still have uses, one tap to hold one. */
import { msgToWorker } from "@iso-game/protocol/index.ts";
import { el, potionIcon } from "../../head/dom.ts";
import { loadPotions, syncInventoryToWorker, usesText } from "./potionStore.ts";

export const BAR_SLOTS = 6;

export async function renderPotionBar(container: HTMLElement, worker: Worker, maxSlots = BAR_SLOTS): Promise<void> {
  const shown = (await loadPotions()).filter((p) => p.remainingUses > 0).slice(0, maxSlots);
  container.innerHTML = "";
  for (const potion of shown) {
    const title = `${potion.name} (${usesText(potion.remainingUses)})`;
    const tile = el("button", { class: "potion-slot", title, "aria-label": title, "data-potion-id": potion.id },
      el("span", { class: "potion-slot-icon" }, potionIcon(potion)),
      el("span", { class: "potion-slot-badge" }, String(potion.remainingUses)),
    );
    tile.addEventListener("click", () => {
      syncInventoryToWorker(worker);
      worker.postMessage(msgToWorker.setActiveTool({ toolId: "use_potion", potionId: potion.id }));
      container.querySelectorAll(".potion-slot").forEach((s) => s.classList.remove("is-selected"));
      tile.classList.add("is-selected");
    });
    container.appendChild(tile);
  }
  for (let i = shown.length; i < maxSlots; i++) container.appendChild(el("div", { class: "potion-slot is-empty" }, "∅"));
}
