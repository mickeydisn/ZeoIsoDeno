/** The chain of actions of a potion being crafted: move up / down, edit, remove. */
import type { PotionActionEntry } from "@iso-game/protocol/index.ts";
import { settingsText } from "./effectWords.ts";
import { el } from "../../head/dom.ts";

export function renderActionList(
  container: HTMLElement,
  actions: PotionActionEntry[],
  labelOf: (func: string) => string,
  onEdit: (index: number) => void,
  onChange: () => void,
): void {
  container.innerHTML = "";
  if (!actions.length) {
    container.appendChild(el("div", { class: "dlg-empty" }, "Aucun effet pour l'instant."));
    return;
  }
  const redraw = () => {
    renderActionList(container, actions, labelOf, onEdit, onChange);
    onChange();
  };
  const move = (i: number, to: number) => {
    [actions[i], actions[to]] = [actions[to], actions[i]];
    redraw();
  };
  actions.forEach((entry, i) => {
    const config = settingsText(entry.config);
    const button = (text: string, title: string, className: string, onClick: () => void, off = false) => {
      const b = el("button", { class: `potion-mini ${className}`, title, "aria-label": title }, text);
      b.disabled = off;
      b.addEventListener("click", onClick);
      return b;
    };
    container.appendChild(el("div", { class: "potion-action" },
      button("↑", "Monter", "", () => move(i, i - 1), i === 0),
      button("↓", "Descendre", "", () => move(i, i + 1), i === actions.length - 1),
      el("span", { class: "potion-action-name" }, labelOf(entry.func)),
      el("span", { class: "potion-action-config" }, config ? `(${config})` : ""),
      button("Régler", "Régler cet effet", "is-edit", () => onEdit(i)),
      button("Enlever", "Enlever cet effet", "is-delete", () => {
        actions.splice(i, 1);
        redraw();
      }),
    ));
  });
}
