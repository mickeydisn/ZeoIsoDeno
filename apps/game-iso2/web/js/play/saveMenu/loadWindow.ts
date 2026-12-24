/// <reference lib="dom" />
/** "Charger une partie": the saves of this browser, newest first. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { PageWindow } from "../../../../../../libs/web/gameUi/pageEntries.ts";
import type { Land, SaveMeta } from "../../../../../../libs/engine/saves/format.ts";
import type { GameSaves } from "../../../../../../libs/web/saves/gameSaves.ts";
import { confirm, noStorage, saveRow, whereLine } from "./parts.ts";
import { dateWords, errorWords, factWords, keptName, keptWords, landWords } from "./words.ts";

export interface LoadGameNow {
  /** The land of the game in progress, or null (none yet). */
  playing(): Land | null;
  /** Puts it in the browser and goes into it. Resolves with a sentence only when it could not. */
  load(save: SaveMeta, copy: string): Promise<string>;
}

export async function loadWindow(win: PageWindow, saves: GameSaves, game: LoadGameNow, problem = ""): Promise<void> {
  let all: SaveMeta[];
  try {
    all = await saves.list();
  } catch (e) {
    console.warn("Saves:", e);
    return noStorage(win);
  }
  const again = (text = "") => void loadWindow(win, saves, game, text);

  async function ask(save: SaveMeta): Promise<void> {
    let kept: string;
    const copy = keptName(save.name);
    try {
      kept = keptWords(save, (await saves.current(save.land))?.content, all, game.playing(), copy);
    } catch (e) {
      return again(errorWords(e));
    }
    confirm(win, [`Charger «\u00a0${save.name}\u00a0» ?`, `${landWords(save.land)} · ${dateWords(save.updated)} · ${factWords(save.facts)}`, kept],
      ["Oui, charger", () => void load(save, copy)], ["Non", () => again()]);
  }

  async function load(save: SaveMeta, copy: string): Promise<void> {
    win.lock(true);
    win.fill(h("p", { class: "zm-ask" }, "Chargement…"));
    const failed = await game.load(save, copy);
    if (!failed) return; // the page opens again
    win.lock(false);
    again(failed);
  }

  const list = h("div", { class: "zs-scroll sv-list" },
    ...all.map((save) => saveRow(save, () => void ask(save))),
    all.length ? null : h("p", { class: "zm-dimtext" }, "Aucune sauvegarde pour l'instant\u00a0: «\u00a0Sauvegarder sous…\u00a0» est dans le menu pause."));
  if (!win.fill(problem ? h("p", { class: "sv-status bad", attrs: { role: "alert" } }, `${problem} La partie en cours n'a pas changé.`) : null, list, whereLine())) return;
  list.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
}
