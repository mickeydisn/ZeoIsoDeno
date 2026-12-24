/** The saved worlds, newest first. Load asks first. */
import { contentHash, type SaveMeta } from "../../../../../../../libs/engine/saves/format.ts";
import { button, el, factsText, message, worldRow } from "./elements.ts";
import { flushWorld, type Game, loadWorld, saves } from "./worldsGame.ts";

/** What becomes of the present world, and the name it is kept under (gameSaves.ts load, flow.ts keepCurrent). */
async function fate(game: Game, list: SaveMeta[], load: SaveMeta, name: string): Promise<string> {
  const here = load.land.id === game.world;
  const world = here ? "The world you are playing" : `The world “${name}”, which this save opens,`;
  const present = await saves().current(load.land);
  if (!present) return `${world} has no change to keep.`;
  const hash = contentHash(present.content);
  if (hash === load.hash) return `${world} is already the same as this one.`;
  const already = list.find((s) => s.kind === "named" && s.hash === hash && s.land.id === load.land.id);
  const when = new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return `${world} is kept first, as “${already?.name ?? `Before loading ${load.name.slice(0, 40)} (${when})`}”.`;
}

export function loadPanel(body: HTMLElement, game: Game, list: SaveMeta[], names: Map<string, string>): void {
  const nameOf = (s: SaveMeta) => names.get(s.land.id) ?? s.land.id;
  const confirm = async (save: SaveMeta) => {
    body.replaceChildren(message("One moment…"));
    let kept: string;
    try {
      await flushWorld(game);
      kept = await fate(game, list, save, nameOf(save));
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
      el("div", "worlds-facts", `World “${nameOf(save)}” · ${factsText(save)}`),
      el("div", "", kept),
      el("div", "worlds-facts", "Close any other tab of this game first."),
      actions,
    );
    body.replaceChildren(box);
  };

  function show() {
    const rows = list.map((s) => worldRow(s, () => confirm(s), nameOf(s)));
    const box = el("div", "worlds-list");
    box.append(el("div", "dlg-label", "Saved games of the worlds"), ...rows.length ? rows : [el("div", "worlds-facts", "No world saved yet.")]);
    body.replaceChildren(box);
  }

  show();
}
