/** The small bar top left: play / create, the inventory, the start screen. */
import { icon, type IconName } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { el } from "../menu/head/dom.ts";

export function initHudBar(modeButton: HTMLElement, openInventory: () => void, openStart: () => void): void {
  const button = (svg: IconName, title: string, id: string, onClick: () => void) => {
    const b = el("button", { class: "hud-btn", id, title, "aria-label": title }, icon(svg));
    b.addEventListener("click", onClick);
    return b;
  };
  document.body.appendChild(el("div", { id: "hudBar" },
    modeButton,
    button("bag", "Ouvrir le sac", "hudInventory", openInventory),
    button("home", "Écran de départ", "hudHome", openStart),
  ));
}
