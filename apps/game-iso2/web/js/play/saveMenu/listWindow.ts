/// <reference lib="dom" />
/**
 * "Mes parties": the games in progress, the named saves and the autosaves of this browser. The rows are those
 * of the "Iso game 2" table of Game World (libs/web/saves/entries.ts): same saves, names and order.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import type { PageWindow } from "../../../../../../libs/web/gameUi/pageEntries.ts";
import { contentHash, type Iso2Content, type Land, type SaveMeta } from "../../../../../../libs/engine/saves/format.ts";
import { type Entry, iso2Rows } from "../../../../../../libs/web/saves/entries.ts";
import { browserContext, type GameSaves } from "../../../../../../libs/web/saves/gameSaves.ts";
import { sameLand } from "../../../../../../libs/web/saves/flow.ts";
import { button, confirm, whereLine } from "./parts.ts";
import { dateWords, errorWords, factWords, keptName, keptWords, landWords, NO_STORAGE, WHERE_LIST } from "./words.ts";

export interface GamesNow {
  /** The land of the game in progress, or null (none yet). */
  playing(): Land | null;
  /** The land and mode under the screens: its row is marked. */
  shown(): Land;
  /** The land "Continuer" takes up: it is not erased. */
  current(): string;
  /** The game of a land and its autosaves. */
  erase(code: string): void;
  /** The small picture of a land. */
  picture(code: string): Promise<string>;
  /** Puts a named save in the browser and goes into it. Resolves with a sentence only when it could not. */
  load(save: SaveMeta, copy: string): Promise<string>;
  /** The same for a content that is no named save. */
  restore(name: string, land: Land, content: Iso2Content, copy: string): Promise<string>;
}

const KINDS: Partial<Record<Entry["kind"], string>> = { play: "En cours", named: "Sauvegarde", auto: "Auto" };
const pictures = new Map<string, Promise<string>>();

export async function listWindow(win: PageWindow, saves: GameSaves, game: GamesNow, problem = ""): Promise<void> {
  const context = browserContext();
  const { entries, problems, refused } = await iso2Rows(context);
  const again = (text = "") => void listWindow(win, saves, game, text);
  const unchanged = (text: string) => again(`${text} La partie en cours n'a pas changé.`);

  async function load(run: () => Promise<string>): Promise<void> {
    win.lock(true);
    win.fill(h("p", { class: "zm-ask" }, "Chargement…"));
    const failed = await run();
    if (!failed) return; // the page opens again
    win.lock(false);
    unchanged(failed);
  }

  /** A named save, or an autosave of a game that is not the one shown: the game held there is kept first. */
  async function ask(e: Entry): Promise<void> {
    const land = e.land!, copy = keptName(e.name);
    let kept: string, run: () => Promise<string>;
    try {
      const held = (await saves.current(land))?.content;
      let hash = e.hash!;
      if (e.local) run = () => game.load(e.local!, copy);
      else {
        // an autosave holds the game only: the character, the book and the bar stay as they are
        const content = { ...held, ...(await e.content!()).content } as Iso2Content;
        hash = contentHash(content);
        run = () => game.restore(e.name, land, content, copy);
      }
      kept = keptWords({ land, hash }, held, await saves.list(), game.playing(), copy);
    } catch (error) {
      return unchanged(errorWords(error));
    }
    const when = e.date ? `${dateWords(e.date)} · ` : "";
    confirm(win, [`Charger «\u00a0${e.name}\u00a0» ?`, `${landWords(land)} · ${when}${factWords(e.facts!)}`, kept],
      ["Oui, charger", () => void load(run)], ["Non", () => again()]);
  }

  function open(e: Entry): void {
    const land = e.land!;
    if (e.kind === "play") return win.playGame(land.code!, !!land.free);
    if (e.kind === "auto" && sameLand(land, game.shown())) return win.loadAuto(e.slot!, () => {});
    void ask(e);
  }

  function row(e: Entry): HTMLElement {
    const land = e.land!, code = land.code, now = e.kind === "play" && sameLand(land, game.shown());
    const map = h("img", { class: "ng-map", attrs: { alt: "", width: "48", height: "48" } }) as HTMLImageElement;
    if (code) {
      if (!pictures.has(code)) pictures.set(code, game.picture(code));
      void pictures.get(code)!.then((src) => (map.src = src));
    }
    const details = [
      e.date ? dateWords(e.date) : "",
      e.facts ? `âge ${e.facts.age}, jour ${e.facts.day}` : "illisible",
      landWords(land),
      now ? "partie actuelle" : "",
    ].filter(Boolean).join(" · ");
    const main = h("button", { type: "button", class: `zm-btn sv-row${now ? " sv-now" : ""}`, dataset: { key: e.key }, disabled: !!e.problem || !code, onclick: () => open(e) },
      h("b", {}, e.name),
      h("span", {}, h("span", { class: "sv-kind" }, KINDS[e.kind] ?? ""), ` · ${details}`));
    const box = h("div", { class: "sv-item" }, map, main);
    // the game in progress is not erased from under the player's feet
    if (e.kind === "play" && !land.free && code && code !== game.current() && !now) {
      box.append(button("Effacer", () => confirm(win, [`Effacer pour toujours «\u00a0${e.name}\u00a0» et ses sauvegardes automatiques ?`],
        ["Oui, effacer", () => (game.erase(code), again())], ["Non", () => again()]), "small"));
    }
    return box;
  }

  const list = h("div", { class: "zs-scroll sv-list" },
    ...entries.map(row),
    entries.length ? null : h("p", { class: "zm-dimtext" }, "Aucune partie pour l'instant."));
  const bad = [problem, refused ? NO_STORAGE : "", problems.length ? "Une sauvegarde automatique est illisible." : ""].filter(Boolean);
  if (!win.fill(...bad.map((text) => h("p", { class: "sv-status bad", attrs: { role: "alert" } }, text)), list, whereLine(WHERE_LIST))) return;
  list.querySelector<HTMLElement>("button:not(:disabled)")?.focus({ preventScroll: true });
}
