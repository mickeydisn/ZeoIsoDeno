/** The saved worlds, newest first. Load asks first. */
import { contentHash, type SaveMeta } from "../../../../../../../libs/engine/saves/format.ts";
import { button, el, factsText, message, worldRow } from "./elements.ts";
import { flushWorld, type Game, loadWorld, saves, WORLD } from "./worldsGame.ts";

/** What becomes of the present world, and the name it is kept under (gameSaves.ts load, flow.ts keepCurrent). */
async function fate(list: SaveMeta[], load: SaveMeta): Promise<string> {
  const present = await saves().current(WORLD);
  if (!present) return "The world you are playing has no change to keep.";
  const hash = contentHash(present.content);
  if (hash === load.hash) return "The world you are playing is already the same as this one.";
  const already = list.find((s) => s.kind === "named" && s.hash === hash && s.land.id === WORLD.id);
  const when = new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return `The world you are playing is kept first, as “${already?.name ?? `Before loading ${load.name.slice(0, 40)} (${when})`}”.`;
}

export function loadPanel(body: HTMLElement, game: Game, list: SaveMeta[]): void {
  const confirm = async (save: SaveMeta) => {
    body.replaceChildren(message("One moment…"));
    let kept: string;
    try {
      await flushWorld(game);
      kept = await fate(list, save);
    } catch (e) {
      return body.replaceChildren(message(`Nothing was changed: ${(e as Error).message}`, false), button("Back", show));
    }
    const box = el("div", "dlg-box worlds-confirm");
    const actions = el("div", "worlds-actions");
    const load = button("Load", async () => {
      body.replaceChildren(message("Loading… the page will reload."));
      try {
        await loadWorld(game, save);
      } catch (e) {
        body.replaceChildren(message(`Nothing was changed: ${(e as Error).message}`, false), button("Back", show));
      }
    }, true);
    actions.append(load, button("Cancel", show));
    box.append(
      el("div", "worlds-name", `Load “${save.name}”?`),
      el("div", "worlds-facts", factsText(save)),
      el("div", "", kept),
      el("div", "worlds-facts", "Close any other tab of this game first."),
      actions,
    );
    body.replaceChildren(box);
  };

  function show() {
    const rows = list.map((s) => worldRow(s, () => confirm(s)));
    const box = el("div", "worlds-list");
    box.append(el("div", "dlg-label", "Saved worlds"), ...rows.length ? rows : [el("div", "worlds-facts", "No world saved yet.")]);
    body.replaceChildren(box);
  }

  show();
}
