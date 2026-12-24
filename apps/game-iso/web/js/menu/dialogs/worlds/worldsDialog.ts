/** The Worlds dialog: save the world under a name, or load one. */
import { dialogs } from "../../dialog.ts";
import { button, message } from "./elements.ts";
import { loadPanel } from "./loadPanel.ts";
import { savePanel } from "./savePanel.ts";
import { addStyle } from "./style.ts";
import { type Game, type Notice, saves, WORLD } from "./worldsGame.ts";

const NO_STORAGE = "Saving and loading worlds is not available: this browser refuses to store them, or its storage is full. You can keep playing.";

export function openWorldsDialog(game: Game, notice: Notice | null = null): void {
  addStyle();
  const { head, body } = dialogs.setPanel("💾 Worlds");
  const panels = { Save: savePanel, Load: loadPanel };
  let asked = 0;

  const tabs = (Object.keys(panels) as (keyof typeof panels)[]).map((name) => button(name, () => show(name)));
  head.append(...tabs);

  async function show(name: keyof typeof panels, first: Notice | null = null) {
    const turn = ++asked;
    tabs.forEach((t) => t.classList.toggle("is-primary", t.textContent === name));
    body.replaceChildren(message("Reading the saved worlds…"));
    try {
      const api = saves();
      if (!await api.available()) {
        tabs.forEach((t) => t.disabled = true);
        body.replaceChildren(message(NO_STORAGE, false));
        return;
      }
      const list = (await api.list()).filter((s) => s.kind === "named" && s.land.id === WORLD.id);
      if (turn !== asked) return;
      const panel = document.createElement("div");
      panel.style.cssText = "display:flex;flex-direction:column;gap:12px;";
      panels[name](panel, game, list);
      body.replaceChildren(...first ? [message(first.text, first.ok)] : [], panel);
    } catch (e) {
      body.replaceChildren(message(`The saved worlds could not be read: ${(e as Error).message}`, false));
    }
  }

  dialogs.open();
  show("Save", notice);
}
