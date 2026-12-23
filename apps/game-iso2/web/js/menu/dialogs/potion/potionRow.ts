/** One potion in the inventory list, with the edit buttons of the admin mode. */
import { ACTION_REGISTRY, type Potion } from "@iso-game/protocol/index.ts";
import { el, potionIcon } from "../../head/dom.ts";
import { sendDeletePotion, sendSavePotion, usesText } from "./potionStore.ts";

export type RowActions = { worker: Worker; onEdit: (potion: Potion) => void };

const smallButton = (text: string, title: string, className: string, onClick: () => void) => {
  const b = el("button", { class: `potion-mini ${className}`, title, "aria-label": title }, text);
  b.addEventListener("click", (e) => {
    e.stopPropagation(); // not a swap
    onClick();
  });
  return b;
};

export function buildPotionRow(potion: Potion, index: number, admin: boolean, { worker, onEdit }: RowActions): HTMLElement {
  const badge = el("span", { class: "potion-uses-badge" }, usesText(potion.remainingUses));
  const row = el("div", { class: "potion-row", "data-index": String(index), "data-potion-id": potion.id },
    el("div", { class: "potion-row-head" },
      el("span", {}, potionIcon(potion)),
      el("span", { class: "potion-row-name" }, potion.name),
      badge,
    ),
  );

  if (potion.actions.length > 0) {
    const n = potion.actions.length;
    const details = el("details", { class: "potion-row-details" }, el("summary", {}, `${n} action${n !== 1 ? "s" : ""}`));
    for (const action of potion.actions) {
      const label = ACTION_REGISTRY.find((a) => a.key === action.func)?.meta?.label ?? action.func;
      const config = Object.entries(action.config).map(([k, v]) => `${k}: ${v}`).join(", ");
      details.appendChild(el("div", {}, config ? `${label} (${config})` : label));
    }
    row.appendChild(details);
  }

  if (admin) {
    row.appendChild(el("div", { class: "potion-row-admin" },
      smallButton("+100", "Ajouter 100 doses", "is-add", () => {
        potion.remainingUses += 100;
        sendSavePotion(potion, worker);
        badge.textContent = usesText(potion.remainingUses);
      }),
      smallButton("Changer", "Changer la potion", "is-edit", () => onEdit(potion)),
      smallButton("Enlever", "Enlever la potion", "is-delete", () => {
        sendDeletePotion(potion.id, worker);
        row.remove();
      }),
    ));
  }
  return row;
}
