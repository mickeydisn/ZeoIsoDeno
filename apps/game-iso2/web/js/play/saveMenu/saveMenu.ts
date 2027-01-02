/// <reference lib="dom" />
/** The entries Iso game 2 adds to the menus: "Parties" (every game and save of this browser, save under a name, export and import), and the creation page. */
import type { PageMenus, PageWindow } from "../../../../../../libs/web/gameUi/menus/pageEntries.ts";
import { freeStore } from "../../../../../../libs/web/gameUi/games/freePlay.ts";
import type { KeyedStore } from "../../../../../../libs/web/gameUi/games/packedStore.ts";
import type { Menus } from "../../../../../../libs/web/gameUi/menus/menus.ts";
import { browserContext, gameSaves, iso2Land } from "../../../../../../libs/web/saves/gameSaves.ts";
import { iso2Name } from "../../../../../../libs/web/saves/entries.ts";
import type { GameIso } from "../gameIso.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { worldList } from "../../../../../../libs/web/saves/worldList.ts";
import { loadInto, NotWritten } from "./loadFlow.ts";
import { listWindow } from "./listWindow.ts";
import { leaveNote, takeNote } from "./note.ts";
import { saveWindow } from "./saveWindow.ts";
import { copiesWords, errorWords } from "./words.ts";

export function saveMenu(jeu: GameIso, store: KeyedStore): PageMenus {
  const saves = gameSaves("iso2");
  const land = () => iso2Land(jeu.worldId(), jeu.free);
  /** Loads in place of the game of a land, then opens the page again. Resolves with a sentence when it could not. */
  async function load(name: string, loader: Pick<typeof saves, "load">, id: string, copy: string): Promise<string> {
    const done = await loadInto(jeu, loader, id, jeu.free ? freeStore(store) : store, copy);
    if (done.status === "failed") {
      return done.error instanceof NotWritten ? "La partie en cours n'a pas pu être écrite dans le navigateur : rien n'a été chargé." : errorWords(done.error);
    }
    if (done.status === "loaded") {
      const { land, keptAs, copies, warning } = done.loaded;
      const kept = keptAs ? ` La partie d'avant est gardée sous «\u00a0${keptAs.name}\u00a0».` : "";
      leaveNote({ free: !!land.free, message: `Partie «\u00a0${name}\u00a0» chargée.${kept}${copiesWords(copies)}${warning ? ` ${warning}` : ""}` });
    } else leaveNote({ free: jeu.free, message: errorWords(done.error) });
    location.reload();
    return "";
  }

  /** "Parties": the list; from it, a game in progress is saved under a name. */
  const openList = (win: PageWindow): void =>
    void listWindow(win, saves, {
      playing: () => (jeu.session ? land() : null),
      shown: () => iso2Land(jeu.worldId(), jeu.free),
      current: () => jeu.lands!.current(),
      picture: async (code) => (await jeu.lands!.draw({ code })).picture,
      load: (save, copy) => load(save.name, saves, save.id, copy),
      restore: (name, at, content, copy) => load(name, { load: () => saves.put(at, content, copy) }, "", copy),
      saveAs: () => void saveWindow(win, saves, { land, write: () => jeu.session?.save() ?? true, back: () => openList(win) }),
    });

  return {
    ownGames: true,
    gameName: (worldId) => iso2Name(browserContext(), iso2Land(worldId)),
    entries: [{
      label: "Parties",
      title: "Parties",
      where: ["pause", "title"],
      open: openList,
    }, {
      label: "Mode création",
      title: "Mode création",
      note: "Un monde à part, pour bâtir librement, sans les règles. Ta partie n'est pas touchée.",
      where: ["title"],
      last: true,
      open: (win) => {
        win.fill(
          h("p", { class: "dim" }, "Choisis le monde à ouvrir. Ces mondes sont à part de ta partie, qui n'est pas touchée."),
          worldList({
            lang: "fr",
            open(id) {
              jeu.session?.save();
              location.href = `./create.html?world=${id}`;
            },
          }),
        );
      },
    }],
  };
}

/** After the reload of a load: straight into the game, and said what was done. */
export async function takeUpLoaded(jeu: GameIso, menus: Menus, shown: () => string): Promise<void> {
  const note = takeNote();
  if (!note) return;
  if (note.free) {
    await jeu.ready; // the free rules need the rules
    jeu.setFree(true);
    jeu.lands!.open(jeu.lands!.freeCurrent(), true);
  }
  menus.play();
  const wait = setInterval(() => {
    if (shown() !== "player") return;
    clearInterval(wait);
    menus.say(note.message, 9000);
  }, 200);
}
