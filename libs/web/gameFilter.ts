/// <reference lib="dom" />
/**
 * The game selector of the asset tools, and the badges that say which games use an asset. The choice is kept in the
 * address (?game=game-iso2), so a link opens the tool on one game. What each game uses comes from the server of the
 * tool (<api>/games: libs/server/asset/gameUse.ts).
 *
 *   const filter = new GameFilter(() => list.render());
 *   root.append(filter.el);
 *   filter.count(items.map((i) => i.games));
 *   items.filter((i) => filter.shows(i.games)), gameBadges(item.games)
 */
import { type GameId, GAMES } from "@iso-engine/registry/games.ts";
import { allAppLinks, APP_LINKS } from "./appNav.ts";
import { h } from "./dom.ts";

export type GameChoice = GameId | "all";

/** The names of the apps menu. The 3D's is read from the server: until then (or without the 3D) its id. */
const names = new Map<string, string>(APP_LINKS.map((a) => [a.id, a.name]));
export const gameName = (id: GameId): string => names.get(id) ?? id;

const PARAM = "game";
export function choiceIn(search: string): GameChoice {
  const asked = new URLSearchParams(search).get(PARAM);
  return GAMES.find((g) => g === asked) ?? "all";
}
/** `href` with the choice written in it ("all": nothing), the rest of the address kept. */
export function withChoice(href: string, choice: GameChoice): string {
  const url = new URL(href);
  if (choice === "all") url.searchParams.delete(PARAM);
  else url.searchParams.set(PARAM, choice);
  return url.href;
}

export class GameFilter {
  readonly el = h("div", { class: "game-filter", attrs: { role: "group", "aria-label": "Game" } });
  choice: GameChoice = choiceIn(location.search);
  private counts: Partial<Record<GameChoice, number>> = {};

  /** `games`: the games the tool speaks of. */
  constructor(private readonly onChange: () => void, private readonly games: readonly GameId[] = GAMES) {
    if (this.choice !== "all" && !games.includes(this.choice)) this.choice = "all";
    this.render();
    void allAppLinks().then((links) => {
      links.forEach((a) => names.set(a.id, a.name));
      this.render();
      document.querySelectorAll<HTMLElement>(".game-badge").forEach((b) => b.textContent = gameName(b.dataset.game as GameId));
    });
  }

  shows(games: readonly GameId[] = []): boolean {
    return this.choice === "all" || games.includes(this.choice);
  }

  /** The number of items of each game, from the games of every item of the tool. */
  count(all: readonly (readonly GameId[])[]): void {
    this.counts = { all: all.length };
    for (const g of this.games) this.counts[g] = all.filter((games) => games.includes(g)).length;
    this.render();
  }

  set(choice: GameChoice): void {
    if (choice === this.choice) return;
    this.choice = choice;
    history.replaceState(null, "", withChoice(location.href, choice));
    this.render();
    this.onChange();
  }

  private render(): void {
    this.el.replaceChildren(...(["all", ...this.games] as const).map((id) => {
      const on = id === this.choice, name = id === "all" ? "All" : gameName(id);
      const button = h("button", { type: "button", class: `game-choice${on ? " on" : ""}`, dataset: { game: id }, attrs: { "aria-pressed": String(on) } }, name, h("span", { class: "count" }, this.counts[id] ?? "…"));
      button.addEventListener("click", () => this.set(id));
      return button;
    }));
  }
}

/** One mark for each game that uses the asset; "no game" when none does. `short`: for a list, the name without the word "game". */
export function gameBadges(games: readonly GameId[] = [], short = false): HTMLElement {
  const text = (g: GameId) => short ? gameName(g).replace(/\s*game\s*/i, " ").trim() : gameName(g);
  return h("span", { class: "game-badges" }, ...games.length ? games.map((g) => h("span", { class: "game-badge", dataset: { game: g }, title: `Used in ${gameName(g)}` }, text(g))) : [h("span", { class: "game-badge none" }, "no game")]);
}
