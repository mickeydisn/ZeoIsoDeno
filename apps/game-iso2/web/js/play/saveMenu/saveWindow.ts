/// <reference lib="dom" />
/** "Sauvegarder sous…": a name, the saves already there (one may be picked to be replaced), and what happened. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { PageWindow } from "../../../../../../libs/web/gameUi/menus/pageEntries.ts";
import type { Land, SaveMeta } from "../../../../../../libs/engine/saves/format.ts";
import type { GameSaves } from "../../../../../../libs/web/saves/gameSaves.ts";
import { button, row, stack, textField, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { confirm, noStorage, saveRow, whereLine } from "./parts.ts";
import { dateWords, errorWords, factWords, NAME_MAX, proposal } from "./words.ts";

export interface SaveGameNow {
  /** Writes the running game in the browser. False: it could not. */
  write(): boolean;
  land(): Land;
  /** Back to the list of the games. */
  back(): void;
}

interface Status {
  text: string;
  bad?: boolean;
}

export async function saveWindow(win: PageWindow, saves: GameSaves, game: SaveGameNow, name?: string, status?: Status): Promise<void> {
  let named: SaveMeta[], wanted: string;
  try {
    const land = game.land();
    named = await saves.list();
    wanted = name ?? proposal(land, (await saves.current(land))?.content);
  } catch (e) {
    console.warn("Saves:", e); // the list itself cannot be read: nothing can be saved here
    return noStorage(win);
  }
  const field = textField({ type: "text", value: wanted, maxLength: NAME_MAX, id: "save-name", class: "ui-grow", autocomplete: "off", spellcheck: false, enterKeyHint: "done" });
  const note = h("p", { class: status?.bad ? "bad" : "ok", attrs: { role: "status" } }, status?.text ?? "");
  const go = button({ text: "Sauvegarder", kind: "go", attrs: { type: "submit" } });
  const again = (text: string, bad = false, typed = field.value) => saveWindow(win, saves, game, typed, { text, bad });

  async function save(typed: string, overwrite: boolean): Promise<void> {
    win.lock(true);
    go.disabled = true;
    try {
      if (!game.write()) return void await again("La partie n'a pas pu être écrite dans le navigateur : rien n'a été sauvegardé.", true, typed);
      const done = await saves.saveAs(typed, game.land(), { overwrite });
      if (done.status === "empty") await again("Il n'y a pas encore de partie à sauvegarder sur cette carte.", true, typed);
      else if (done.status === "saved") await again(`Partie sauvegardée sous «\u00a0${done.meta.name}\u00a0».`, false, done.meta.name);
      else {
        const old = done.meta;
        confirm(win, [`Remplacer la sauvegarde «\u00a0${old.name}\u00a0» ?`, `Elle date du ${dateWords(old.updated)} : ${factWords(old.facts)}.`],
          ["Oui, remplacer", () => void save(typed, true)],
          ["Non, changer de nom", () => void saveWindow(win, saves, game, typed)]);
      }
    } catch (e) {
      await again(errorWords(e), true, typed);
    } finally {
      win.lock(false);
    }
  }

  const form = h("form", { class: "ui-stack", noValidate: true },
    h("label", { htmlFor: "save-name" }, "Nom de la sauvegarde"), row(field, go));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (go.disabled) return;
    const typed = field.value.trim();
    if (typed) return void save(typed, false);
    note.textContent = "Donne un nom à la sauvegarde.";
    note.className = "bad";
    field.focus();
  });
  const pick = (s: SaveMeta) => saveRow(s, () => {
    field.value = s.name;
    note.textContent = `«\u00a0Sauvegarder\u00a0» remplacera «\u00a0${s.name}\u00a0», après confirmation.`;
    note.className = "ok";
    field.focus();
  });
  if (!win.fill(form, note, named.length ? title("Sauvegardes existantes") : null, stack(...named.map(pick)), whereLine(), button({ text: "Retour à la liste", data: { do: "back" }, press: () => game.back() }))) return;
  field.focus({ preventScroll: true });
  field.select();
}
