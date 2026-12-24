/** The Worlds dialog: the worlds of this browser (open, new, rename, erase), save the open one under a name, load a save. */
import { dialogs } from "../../dialog.ts";
import { button, message } from "./elements.ts";
import { loadPanel } from "./loadPanel.ts";
import { savePanel } from "./savePanel.ts";
import { addStyle } from "./style.ts";
import { type Game, type Notice, openWorld, saves } from "./worldsGame.ts";
import { worldList } from "../../../../../../../libs/web/saves/worldList.ts";
import { listWorlds, worldsContext } from "../../../../../../../libs/web/saves/worlds.ts";

const NO_STORAGE = "Saving and loading worlds is not available: this browser refuses to store them, or its storage is full. You can keep playing.";

export function openWorldsDialog(game: Game, notice: Notice | null = null): void {
  addStyle();
  const { head, body } = dialogs.setPanel("💾 Worlds");
  const panels = {
    Worlds: (body: HTMLElement) => body.replaceChildren(worldList({ lang: "en", current: game.world, open: (id) => openWorld(game, id) })),
    Save: savePanel,
    Load: loadPanel,
  };
  let asked = 0;

  const tabs = (Object.keys(panels) as (keyof typeof panels)[]).map((name) => button(name, () => show(name)));
  head.append(...tabs);

  async function show(name: keyof typeof panels, first: Notice | null = null) {
    const turn = ++asked;
    tabs.forEach((t) => t.classList.toggle("is-primary", t.textContent === name));
    body.replaceChildren(message("Reading the saved worlds…"));
    try {
      if (name === "Worlds") {
        const panel = document.createElement("div");
        panels.Worlds(panel);
        body.replaceChildren(...first ? [message(first.text, first.ok)] : [], panel);
        return;
      }
      const api = saves();
      if (!await api.available()) {
        tabs.forEach((t) => t.disabled = t.textContent !== "Worlds");
        body.replaceChildren(message(NO_STORAGE, false));
        return;
      }
      const list = (await api.list()).filter((s) => s.kind === "named");
      const names = new Map((await listWorlds(worldsContext(), game.world, "en")).map((w) => [w.id, w.name]));
      if (turn !== asked) return;
      const panel = document.createElement("div");
      panel.style.cssText = "display:flex;flex-direction:column;gap:12px;";
      panels[name](panel, game, list, names);
      body.replaceChildren(...first ? [message(first.text, first.ok)] : [], panel);
    } catch (e) {
      body.replaceChildren(message(`The saved worlds could not be read: ${(e as Error).message}`, false));
    }
  }

  dialogs.open();
  show("Worlds", notice);
}
