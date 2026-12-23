/** The small bar top left: play / create, the inventory, the start screen. */
import { el } from "../menu/head/dom.ts";

export function initHudBar(modeButton: HTMLElement, openInventory: () => void, openStart: () => void): void {
  const button = (text: string, title: string, id: string, onClick: () => void) => {
    const b = el("button", { class: "hud-btn", id, title, "aria-label": title }, text);
    b.addEventListener("click", onClick);
    return b;
  };
  document.body.appendChild(el("div", { id: "hudBar" },
    modeButton,
    button("🎒", "Open the inventory", "hudInventory", openInventory),
    button("🏠", "Start screen", "hudHome", openStart),
  ));
}
