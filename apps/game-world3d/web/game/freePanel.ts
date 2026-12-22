/** The corner of the "Tout débloqué" mode: its mention, every item to take, and more citizens. */
import { h } from "../../../../libs/web/dom.ts";
import { giveItem, welcome } from "./freePlay.ts";
import type { GameSession } from "./session.ts";

export function freePanel(host: HTMLElement, session: () => GameSession | null, changed: () => void) {
  const note = h("span", {});
  const list = h("div", { hidden: true, style: { display: "none", flexWrap: "wrap", gap: "4px", maxWidth: "320px", maxHeight: "40vh", overflow: "auto" } });
  const button = (label: string, on: (s: GameSession) => string) =>
    h("button", {
      type: "button",
      onclick: () => {
        const s = session();
        if (!s) return;
        note.textContent = on(s);
        changed();
      },
    }, label);
  const items = button("Objets", (s) => {
    if (!list.childElementCount) {
      list.append(...s.rules.items.map((i) => button(i.name, (now) => (giveItem(now, i.id) ? "" : "Sac plein."))));
    }
    list.style.display = list.style.display === "none" ? "flex" : "none";
    list.hidden = list.style.display === "none";
    return "";
  });
  const root = h("div", { class: "free-panel", hidden: true, style: { position: "absolute", left: "8px", top: "40%", zIndex: "5", padding: "6px", borderRadius: "6px", background: "rgba(30, 22, 14, 0.85)", color: "#f3e6c8" } },
    h("b", {}, "Tout débloqué "), items,
    button("+ 5 habitants", (s) => (welcome(s, 5) ? "" : "Pose d'abord un bâtiment.")),
    h("div", {}, note), list);
  host.append(root);
  return { show: (on: boolean) => void (root.hidden = !on) };
}
