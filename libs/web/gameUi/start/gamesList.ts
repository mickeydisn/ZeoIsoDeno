/// <reference lib="dom" />
/** The games of this browser: the small map of each, its age and time; play it, or erase it after a yes. */
import { h } from "../../dom.ts";
import { LAND_TYPES, typeOf } from "@iso-engine/generator/map/lands/lands.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import type { GameLands } from "../menus/stage.ts";
import { button, say, stack } from "../kit/pieces.ts";

export interface GamesListOptions {
  lands: GameLands;
  describe(s: GameState): string;
  play(code: string): void;
  /** Draws the list again (a game was erased, or the player said no). */
  again(): void;
}

/** A land as the player reads it. */
export const landName = (code: string) => `${LAND_TYPES.find((t) => t.id === typeOf(code))?.name ?? "Première vallée"} (${code})`;

export function gamesList(o: GamesListOptions): HTMLElement {
  const list = o.lands.list();
  return stack(...list.map(({ code, state }) => {
    const map = h("img", { class: "map small", attrs: { alt: "" } }) as HTMLImageElement;
    void o.lands.draw({ code }).then((land) => (map.src = land.picture));
    const ask = () => row.replaceChildren(
      h("div", { class: "text" }, h("b", {}, `Effacer pour toujours « ${landName(code)} » ?`)),
      button({ text: "Oui, effacer", kind: "no", data: { do: "erase" }, press: () => (o.lands.erase(code), o.again()) }),
      button({ text: "Non", kind: "go", data: { do: "keep" }, press: () => o.again() }));
    const row: HTMLElement = say(landName(code), o.describe(state), {
      picture: map,
      data: { code },
      actions: [
        button({ text: "Jouer", kind: "go", data: { do: "play" }, press: () => o.play(code) }),
        // the game in progress is not erased from under the player's feet
        ...(code === o.lands.current() ? [] : [button({ text: "Effacer", data: { do: "ask" }, press: ask })]),
      ],
    });
    return row;
  }));
}
