/** Save the world under a name; a taken name is written over only after a yes. */
import type { SaveMeta } from "../../../../../../../libs/engine/saves/format.ts";
import { button, dateText, el, factsText, message, worldRow } from "./elements.ts";
import { flushWorld, type Game, saves } from "./worldsGame.ts";

const proposal = () => `World ${new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;

export function savePanel(body: HTMLElement, game: Game, list: SaveMeta[], names: Map<string, string>): void {
  const land = { id: game.world };
  const input = el("input", "dlg-input");
  input.value = proposal();
  input.maxLength = 80;
  input.setAttribute("aria-label", "Name of the world");
  const status = el("div");
  const named = el("div", "worlds-list");
  let busy = false;

  const fill = (all: SaveMeta[]) => {
    const rows = all.map((s) =>
      worldRow(s, () => {
        input.value = s.name;
        askOverwrite(s);
      }, names.get(s.land.id) ?? s.land.id)
    );
    named.replaceChildren(...rows.length ? [el("div", "dlg-label", "Saved worlds (press one to replace it)"), ...rows] : []);
  };

  const askOverwrite = (old: SaveMeta) => {
    const box = el("div", "dlg-box worlds-confirm");
    const actions = el("div", "worlds-actions");
    actions.append(button("Replace it", () => save(true, old.name), true), button("Cancel", () => status.replaceChildren()));
    box.append(el("div", "", `“${old.name}” already exists (${factsText(old)}). Replace it with the world you are playing?`), actions);
    status.replaceChildren(box);
    box.scrollIntoView({ block: "nearest" });
  };

  async function save(overwrite = false, name = input.value.trim()) {
    if (busy) return;
    if (!name) return status.replaceChildren(message("Give the world a name.", false));
    busy = true;
    status.replaceChildren(message("Saving…"));
    try {
      await flushWorld(game);
      const done = await saves().saveAs(name, land, { overwrite });
      if (done.status === "exists") askOverwrite(done.meta);
      else if (done.status === "empty") status.replaceChildren(message("Nothing to save yet: the world has not been changed.", false));
      else {
        status.replaceChildren(message(`Saved “${done.meta.name}” (${done.meta.facts.tiles ?? 0} saved tiles, ${dateText(done.meta.updated)}).`));
        fill(await saves().list());
      }
    } catch (e) {
      status.replaceChildren(message(`Not saved: ${(e as Error).message}`, false));
    } finally {
      busy = false;
    }
  }

  // typing a name must not walk the player; Escape still closes the dialog
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") return;
    e.stopPropagation();
    if (e.key === "Enter") save();
  });

  const field = el("label", "dlg-field");
  field.append(el("span", "dlg-label", "Name"), input);
  const line = el("div", "worlds-save");
  line.append(field, button("Save", () => save(), true));
  fill(list);
  body.replaceChildren(line, status, named, el("div", "worlds-facts", "Worlds are kept in this browser."));
}
