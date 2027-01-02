/** "Play" hides the editing menus, "Create" shows them. The choice is remembered. */
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { el } from "../menu/head/dom.ts";
import { load, save } from "./storage.ts";

export type Mode = "play" | "create";

export const savedMode = (): Mode | null => {
  const m = load<string>("mode", "");
  return m === "play" || m === "create" ? m : null;
};

export function initPlayerMode(initial: Mode, apply: (mode: Mode) => void) {
  let mode = initial;
  const button = el("button", { class: "hud-btn hud-mode", id: "modeSwitch" });
  const draw = () => {
    const title = mode === "play" ? "Créer : montrer les outils" : "Se promener : cacher les outils";
    button.replaceChildren(...(mode === "play" ? [icon("create"), "Créer"] : [icon("play"), "Se promener"]));
    button.title = title;
    button.setAttribute("aria-label", title);
    document.body.dataset.mode = mode;
  };
  const set = (next: Mode) => {
    mode = next;
    save("mode", mode);
    draw();
    apply(mode);
  };
  button.addEventListener("click", () => set(mode === "play" ? "create" : "play"));
  draw();
  apply(mode);
  return { button, set, get: () => mode };
}
