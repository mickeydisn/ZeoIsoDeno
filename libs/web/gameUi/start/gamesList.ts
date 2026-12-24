/// <reference lib="dom" />
/** The games of this browser: the small map of each, its age and time; play it, or erase it after a yes. */
import { h } from "../../dom.ts";
import { LAND_TYPES, typeOf } from "@iso-engine/generator/map/lands.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import type { GameLands } from "../stage.ts";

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
  return h("div", { class: "zs-scroll ng-games" }, ...list.map(({ code, state }) => {
    const map = h("img", { class: "ng-map small", attrs: { alt: "", width: "64", height: "64" } }) as HTMLImageElement;
    void o.lands.draw({ code }).then((land) => (map.src = land.picture));
    const row = h("div", { class: "ng-row ng-game", dataset: { code } });
    const ask = () => row.replaceChildren(
      h("span", {}, `Effacer pour toujours « ${landName(code)} » ?`),
      h("button", { type: "button", class: "zm-btn small danger", onclick: () => (o.lands.erase(code), o.again()) }, "Oui, effacer"),
      h("button", { type: "button", class: "zm-btn small primary", onclick: () => o.again() }, "Non"));
    row.append(map, h("span", {}, h("b", {}, landName(code)), h("br", {}), o.describe(state)),
      h("button", { type: "button", class: "zm-btn small primary ng-play", onclick: () => o.play(code) }, "Jouer"),
      // the game in progress is not erased from under the player's feet
      ...(code === o.lands.current() ? [] : [h("button", { type: "button", class: "zm-btn small", onclick: ask }, "Effacer")]));
    return row;
  }));
}
