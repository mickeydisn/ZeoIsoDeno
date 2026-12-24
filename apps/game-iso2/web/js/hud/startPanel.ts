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
  const panel = el("div", { id: "startPanel", class: "hud-screen", role: "dialog", "aria-label": "Départ" },
    el("div", { class: "hud-card" },
      el("h1", {}, "ZeoIso"),
      el("p", {}, "Les outils de création : peins un monde et bâtis, sans rien payer."),
      el("p", {}, "Avance avec les flèches ou Z Q S D. Touche un habitant ou un bâtiment pour en savoir plus."),
      el("div", { class: "hud-row" },
        option("play", "Se promener", "Marcher dans le monde"),
        option("create", "Créer", "Changer le monde avec les outils"),
      ),
    ),
  );
  document.body.appendChild(panel);
}
