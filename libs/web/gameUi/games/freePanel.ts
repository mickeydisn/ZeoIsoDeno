/** The corner of the "Tout débloqué" mode: its mention, every item to take, and more citizens. */
import { h } from "../../dom.ts";
import { giveItem, welcome } from "./freePlay.ts";
import { button } from "../kit/pieces.ts";
import type { GameSession } from "./session.ts";

export function freePanel(host: HTMLElement, session: () => GameSession | null, changed: () => void) {
  const note = h("small", {});
  const list = h("div", { class: "ui-row wrap free-list ui-scroll", hidden: true });
  const act = (label: string, on: (s: GameSession) => string) =>
    button({
      text: label,
      mini: true,
      press: () => {
        const s = session();
        if (!s) return;
        note.textContent = on(s);
        changed();
      },
    });
  const items = act("Objets", (s) => {
    if (!list.childElementCount) list.append(...s.rules.items.map((i) => act(i.name, (now) => (giveItem(now, i.id) ? "" : "Sac plein."))));
    list.hidden = !list.hidden;
    return "";
  });
  const root = h("div", { class: "free-panel ui ui-box", hidden: true },
    h("b", { class: "gold" }, "Tout débloqué "), items,
    act("+ 5 habitants", (s) => (welcome(s, 5) ? "" : "Pose d'abord un bâtiment.")),
    h("div", {}, note), list);
  host.append(root);
  return { show: (on: boolean) => void (root.hidden = !on) };
}
