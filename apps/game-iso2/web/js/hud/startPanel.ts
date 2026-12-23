/** The first screen: play or create. Shown on the first visit, and again with the home button. */
import { el } from "../menu/head/dom.ts";
import type { Mode } from "./playerMode.ts";

export function showStartPanel(choose: (mode: Mode) => void): void {
  document.getElementById("startPanel")?.remove();
  const option = (mode: Mode, text: string, title: string) => {
    const b = el("button", { class: "dlg-btn is-primary", title, "data-start": mode }, text);
    b.addEventListener("click", () => {
      panel.remove();
      choose(mode);
    });
    return b;
  };
  const panel = el("div", { id: "startPanel", class: "hud-screen", role: "dialog", "aria-label": "Start" },
    el("div", { class: "hud-card" },
      el("h1", {}, "ZeoIso"),
      el("p", {}, "Creative mode: paint a world, build, make potions, without costs."),
      el("p", {}, "Move with the arrows or Z Q S D. Tap a citizen or a building to know more."),
      el("div", { class: "hud-row" },
        option("play", "▶️ Play", "Walk around the world"),
        option("create", "🛠️ Create", "Edit the world with the menus"),
      ),
    ),
  );
  document.body.appendChild(panel);
}
