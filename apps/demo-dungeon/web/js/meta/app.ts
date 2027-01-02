/// <reference lib="dom" />
/**
 * The menus, as those of a game for a phone: the first page, « Jeux d’arène » and the trophies. The first page keeps « Mes belles arènes » on top, then two
 * steps: five games win decks, a door leads to the games played with them (the persistent worlds first). Then the
 * path of each game with the way it is played kept in sight over it (difficulty, ground, size, day or night), and sheets
 * that come from below for that way, a place, the player and the settings. The rules are in progress.ts, the badges in badges.ts.
 */
import { type Definition, DEFINITIONS, drawnRatio, isSeen } from "@iso-game/page/definition.ts";
import { h, readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import { glyph, points, starRow, xpBar } from "../ending.ts";
import { picture } from "../icons.ts";
import { artRatio } from "../pixels.ts";
import type { Event } from "../noise.ts";
import { type GameId, GAMES, offers3D, placeOf, type Place, PLAYED, type PlayedId, PLACES, placesOf, RELICS } from "./places.ts";
import { type FaceId, FACES } from "./faces.ts";
import { fits, groundFor, isLinked, LACKS, type LinkedGame } from "../decks/base.ts";
import { Shelf } from "../decks/choose.ts";
import { deckOf, flowsRow, medalsRow, type Menu, ownActs, removeAct, runsOf, SIZE_NAMES, trophySign } from "../decks/mine.ts";
import { itemBadge } from "../items/view.ts";
import { type Item, itemsIn } from "../items/items.ts";
import { openIn, opensOf } from "../items/links.ts";
import { DECKS } from "../decks/decks.ts";
import { GAME_SIGNS, TIER_NAMES } from "../decks/signs.ts";
import type { Level } from "../beasts/hero.ts";
import { lacksOf } from "../decks/rights.ts";
import { howToCity } from "../howto.ts";
import { type ArenaSave, type DeckId, sizeOfSave } from "../decks/types.ts";
import { type Arenas, MOST_ARENAS } from "./arenas.ts";
import { AXES, bitAt, LEVEL_IDS, bitOf, MANY, RELIEFS, SIZES, THIRD, countOf, EACH, type Way } from "./badges.ts";
import { ARENA_WORLDS, arenaInWorld, shownWorlds, siteOf, worldOf } from "./worlds.ts";
import { allWon, ARENA_GAMES, type ArenaGame, totalOf, wonSites } from "./won.ts";
import { type CityRun, dayOf, levelOf, OUTFITS, type Outfit, type Progress, titleOf, type Track, trackOf, TROPHIES, WORTH } from "./progress.ts";
import { askedOf } from "./tally.ts";
import { FOUNDRY } from "../foundry/about.ts";
import { FOYERS } from "../foyers/about.ts";
import { HORDE } from "../horde/about.ts";
import { METRO } from "../metro/about.ts";
import { REMPART } from "../rempart/about.ts";
import { Docs } from "../docs/page.ts";
import { arenaBest, bestOf, bestRuns } from "../others/play.ts";
import { kept as factories, said as factorySaid } from "../foundry/score.ts";
import type { SideAbout, SideId } from "../others/types.ts";

/** The persistent worlds, in their order on « Jeux d’arène »: what one does there and the decks they live on (decks/base.ts). */
const WORLDS: readonly { id: LinkedGame | "bigmap"; says: string; decks?: string }[] = [
  { id: "foyers", says: "Trace les voies qui font vivre les Foyers", decks: "Incendie ou Fête" },
  { id: "foundry", says: "Bâtis ton usine, sers les commandes", decks: "Livraison ou Mission" },
  { id: "rempart", says: "Récolte, bâtis et tiens face aux monstres", decks: "Donjon" },
  { id: "bigmap", says: "Relie tous tes mondes sur une seule carte" },
];
/** Where the last world picked for an arena is kept. */
const ARENA_WORLD = "demo-dungeon:arena-world";
/** How « Jusqu’à l’aube » is looked at: « top » or « 3d ». */
const HORDE_VIEW = "demo-dungeon:horde-view";
/** How a game apart is played, one line by sign. */
const howList = (how: SideAbout["how"]): HTMLElement => h("ul", { class: "how" }, ...how.map(([sign, says, color]) => h("li", {}, h("i", { class: "badge", style: color ? { color } : {} }, glyph(sign)), h("span", {}, says))));
/** Where the menus are: one game, the « Documentation » (docs/), or the first page (null). */
type Stage = GameId | "docs" | SideArena | null;
/** « Documentation », right under « Mes decks ». */
const DOCS = { title: "Documentation" };
/** The games apart that are played in an arena (others/): an arena pressed there asks for its world only. */
type SideArena = Extract<ArenaGame, SideId>;
const SIDE_ARENAS: readonly SideArena[] = ["foundry", "rempart", "foyers", "horde"];
const isSideArena = (g: Stage): g is SideArena => (SIDE_ARENAS as readonly Stage[]).includes(g);
/** What the linked games say of an arena: on the button that starts, and under its decks. */
const SIDE_SAYS: Partial<Record<SideArena, { play: string; brings: string }>> = {
  foundry: { play: "Bâtir dans", brings: "Le deck Livraison chrono ou Mission donne le sol et l’enceinte. Tes bâtiments sont les ateliers de l’usine, entre la porte d’entrée et la porte de sortie." },
  rempart: { play: "Défendre", brings: "Le deck Donjon donne le sol, ce qu’on récolte, ce que les tourelles consomment et les monstres qui viennent." },
  foyers: { play: "Habiter", brings: "Le deck Panique incendie ou Grande fête donne le sol, ce que les Foyers prennent et ce qu’ils rendent." },
};
const isArenaGame = (g: Stage): g is ArenaGame => (ARENA_GAMES as readonly Stage[]).includes(g);
/** How many of an arena's things its sheet shows. */
const THINGS = 8;

/** How a place is played; kept from a visit to the next. */
export interface Choice extends Way {
  /** Of all but a dungeon. */
  time: "day" | "night";
  /** The world that is played: its number and seed (worlds.ts); its size and ground are those of the choice then. */
  world?: number;
  seed?: number;
  /** The « 3D » track of a game in IN_3D (places.ts): the camera behind the hero, the rules of normal, kept on its own track. */
  third?: true;
}
export const TIMES: { id: Choice["time"]; name: string }[] = [{ id: "day", name: "Jour" }, { id: "night", name: "Nuit" }];

export interface AppActions {
  play(place: Place, pick: Choice): void;
  define(d: Definition): void;
  sound(on: boolean): void;
  /** Smoke, shaking, fireworks. */
  effects(on: boolean): void;
  /** Soft edges and shadows behind the player. */
  fine(on: boolean): void;
  /** All is open, or only what was won. */
  all(on: boolean): void;
  dress(o: Outfit): void;
  tell(e: Event): void;
  /** An arena is to be built, or gone on with. */
  build(save: ArenaSave): void;
  /** « La Grande Arène » with this arena. */
  playArena(save: ArenaSave, track: Track): void;
  /** « Les Mauvais Coups » with this arena, always in 3D. */
  city(save: ArenaSave, level: Level): void;
  /** A game apart is played (others/). */
  /** `arena`: the one the night is played with. */
  side(id: SideId, track: Track, arena?: ArenaSave, third?: boolean): void;
  /** A surprise is being composed: it may be grown ahead; `whole`: as 3D asks for it. */
  prepare(save: ArenaSave, whole?: boolean): void;
  /** The choice, to be kept. */
  keep(pick: Choice): void;
}
export interface Settings { definition: Definition; sound: boolean; effects: boolean; fine: boolean }
/** The first page, and the two reached from its buttons. */
type Page = "play" | "more" | "prizes";
const TITLES: Record<Exclude<Page, "play">, string> = { more: "Jeux d’arène", prizes: "Trophées" };
const SAYS: Record<Definition["id"], string> = { mini: "Très gros pixels", extra: "Gros pixels, couleurs de pixel art", light: "Pour un téléphone lent", middle: "Bon compromis", fine: "La plus nette" };

const image = (id: string) => h("img", { src: `img/${id}.png`, alt: "", loading: "lazy", draggable: false });

export class App {
  readonly el = h("div", { class: "app" });
  private top = h("header", { class: "topbar" });
  /** The way one plays, over the path of a game. */
  private ways = h("div", { class: "ways", hidden: true });
  private body = h("main", { class: "page" });
  private sheetEl = h("div", { class: "veil", hidden: true });
  private page: Page = "play";
  /** The path shown over the pages. */
  private game: Stage = null;
  /** The pages one came through, for the way back. */
  private from: Stage[] = [];
  /** The game chosen on the sheet of an arena. */
  private sheetGame: ArenaGame = "arena";
  /** The level chosen for a night of « Jusqu’à l’aube », and the arena it was chosen for. */
  private hordeLevel: { id: string; level: Level } | null = null;
  /** Until it is pressed again, all is not lost. */
  private sure = false;
  /** The world the sheet of a place is on. */
  private world = 1;
  /** Whether the sheet lists every world, not only those still to win. */
  private allWorlds = false;
  /** The screens of « Ma belle arène ». */
  private shelf: Shelf;
  private menu: Menu;
  private docs = new Docs((look, press, ...inside) => this.button(look, press, ...inside) as HTMLButtonElement, {
    tierOf: (id) => this.progress.tierOf(id), reachable: (id) => !this.progress.shut(placeOf(id)), sheet: (title, ...inside) => this.sheet(title, ...inside), under: (back) => this.beneath = back, play: (id) => (this.close(), this.open(placeOf(id))),
    arenas: () => this.arenas.list(), openArena: (save, game) => (this.close(), this.sheetGame = game, this.night(save)), build: (id) => this.buildWith(id), mine: () => (this.close(), this.show("mine")),
  });
  /** What comes back when the sheet is shut by hand (the thing of the documentation it was opened from). */
  private beneath: (() => void) | null = null;

  constructor(private progress: Progress, private arenas: Arenas, private pick: Choice, private settings: Settings, private act: AppActions) {
    this.shelf = new Shelf(this.menu = {
      button: (look, press, ...inside) => this.button(look, press, ...inside), sheet: (title, ...inside) => this.sheet(title, ...inside), close: () => this.close(),
      toast: (...inside) => this.toast(...inside), redraw: (top) => { const at = top ? 0 : this.body.scrollTop; this.draw(), this.body.scrollTop = at; },
    }, progress, arenas, {
      free: () => isSideArena(this.game), linked: () => isLinked(this.game) ? this.game : undefined, build: act.build, prepare: (save) => !isSideArena(this.sheetGame) && act.prepare(this.inWorld(save), this.sheetGame === "city" || undefined), solid: () => this.game === "city",
      play: (save) => this.night(save), toBuild: () => this.show("mine"), docs: (deck) => this.toDocs(deck), note: (a) => this.game === "foundry" || this.game === "rempart" || this.game === "foyers" ? this.recordNote(this.game, a.id) : undefined,
      // (a place that is shut only says what opens it)
      open: (p) => progress.shut(p) ? this.toast(this.opening(p)) : this.open(p),
    });
    this.el.append(this.top, this.ways, this.body, this.sheetEl);
    this.sheetEl.addEventListener("click", (e) => e.target === this.sheetEl && this.dismiss());
  }

  private get day(): string {
    return dayOf(new Date());
  }
  private button = (look: string, press: () => void, ...inside: (Node | string | null)[]) => h("button", { type: "button", class: look, onclick: () => (this.act.tell("tap"), press()) }, ...inside);

  /** The menus come back: where one left them (« others », a page that is gone, means the same), or the path of a game. */
  show(to: Stage | "others" = this.game): void {
    const game = to === "others" ? this.game : to;
    if (game !== this.game) {
      const at = this.from.indexOf(game);
      // (a page already come through: one goes back to it, as it was left)
      if (!game) this.from = [];
      else if (at >= 0) this.from.length = at;
      else this.from.push(this.game);
      if (at < 0 && game !== "docs") this.shelf.reset();
      if (isArenaGame(game)) this.sheetGame = game;
    }
    this.el.hidden = false, this.game = game, this.close(), this.draw(), this.body.scrollTop = 0;
    this.body.querySelector(".now")?.scrollIntoView({ block: "center" });
  }
  private toDocs(deck?: DeckId): void {
    this.docs.at(deck), this.show("docs");
  }
  /** From the documentation to a new arena with that deck; the way back leads to the documentation. */
  private buildWith(id: DeckId): void {
    if (this.arenas.list().length >= MOST_ARENAS) return this.toast(`${MOST_ARENAS} arènes : supprimes-en une`);
    // (gone through « Mes belles arènes » already: it stays behind, under the documentation)
    if (this.game !== "mine") this.from.push(this.game), this.game = "mine";
    this.shelf.reset(), this.close(), this.shelf.startWith(id), this.body.scrollTop = 0;
  }
  hide(): void {
    this.el.hidden = true, this.close();
  }
  /** One step back; false: there is none. */
  back(): boolean {
    if (!this.sheetEl.hidden) return this.dismiss(), true;
    if (this.game === "mine" && this.shelf.back()) return true;
    if (this.game === "docs" && this.docs.back()) return true;
    if (this.game) return this.show(this.from.at(-1) ?? null), true;
    if (this.page !== "play") return this.turn("play"), true;
    return false;
  }

  private draw(): void {
    const { progress, game } = this, all = game === "mine" || isArenaGame(game), docs = game === "docs", { level, had, of } = levelOf(progress.kept.xp);
    if (game) this.top.replaceChildren(
      this.button("sq", () => this.back(), glyph("arrow")),
      h("h1", {}, game === "mine" ? this.shelf.title : game === "docs" ? DOCS.title : isSideArena(game) ? FACES[game].name : GAMES[game].name),
      ...(docs ? [] : [h("span", { class: "purse" }, glyph(all ? "cards" : "star"), all ? `${PLACES.filter((p) => progress.tierOf(p.id) !== "shut").length} / ${PLACES.length}` : `${progress.stars(game)} / ${placesOf(game).length * 3}`)]));
    else if (this.page !== "play") this.top.replaceChildren(this.button("sq", () => this.back(), glyph("arrow")), h("h1", {}, TITLES[this.page]));
    else {
      const ring = h("b", { class: "level ring", style: { "--had": `${had / of * 360}deg` } }, h("span", {}, String(level)));
      this.top.replaceChildren(
        this.button("me", () => this.profile(), ring, h("span", {}, titleOf(level), h("small", {}, `${had} / ${of} XP`))),
        h("span", { class: "purse" }, glyph("star"), String(progress.stars())),
        this.button("sq", () => this.config(), glyph("gear")));
    }
    for (const b of this.top.querySelectorAll(".sq")) b.setAttribute("aria-label", game || this.page !== "play" ? "Retour" : "Réglages");
    this.el.dataset.game = game ?? "";
    this.ways.hidden = !game || all || docs;
    if (game && !all && game !== "docs") this.ways.replaceChildren(...this.chips(game));
    this.body.replaceChildren(h("div", { class: "col" }, ...(game === "arena" ? this.shelf.toPlay() : game === "mine" ? this.shelf.nodes() : game === "city" ? this.city() : game === "docs" ? this.docs.nodes() : game === "horde" ? this.horde() : game === "foundry" ? this.foundry() : game === "rempart" ? this.linked(REMPART, "Mes remparts") : game === "foyers" ? this.linked(FOYERS, "Mes foyers") : game ? this.path(game) : this.page === "play" ? this.home() : this.page === "more" ? this.more() : this.prizes())));
  }

  /** To a page of the menus, from its top. */
  private turn(page: Page): void {
    this.page = page, this.draw(), this.body.scrollTop = 0;
  }

  /** The decks already won: the places that are open. */
  private get won(): DeckId[] {
    return PLACES.filter((p) => this.progress.tierOf(p.id) !== "shut").map((p) => p.id as DeckId);
  }
  /** The first page: one's arenas on top, then the two steps, win decks and go play with them. */
  private home(): Node[] {
    const { progress } = this;
    const decks = this.won.length, arenas = this.arenas.list().length;
    const step = (n: number, title: string, ...inside: Node[]) => h("section", { class: "home-step" }, h("h2", {}, h("i", {}, String(n)), title), ...inside);
    const square = (id: PlayedId) => {
      const all = placesOf(id), have = all.filter((p) => progress.tierOf(p.id) !== "shut").length;
      return this.tile(id, () => this.show(id), h("span", { class: "share" }, h("i", { class: "meter" }, h("i", { style: { width: `${have / all.length * 100}%` } })), glyph("cards"), `${have}/${all.length}`));
    };
    const figure = (sign: string, n: number, says: string) => h("span", { class: n ? "" : "none", attrs: { role: "img", "aria-label": `${n} ${says}` } }, glyph(sign), String(n));
    const mine = this.button("game mine", () => this.show("mine"), h("i", { class: "sign" }, glyph("hammer")), h("span", {}, h("b", {}, GAMES.mine.name), h("small", {}, GAMES.mine.says)),
      h("span", { class: "won-in" }, figure("cards", decks, `deck${decks > 1 ? "s" : ""}`), figure("box", arenas, `arène${arenas > 1 ? "s" : ""}`)), glyph("arrow"));
    const prizes = this.button("to-prizes", () => this.turn("prizes"), glyph("cup"));
    prizes.setAttribute("aria-label", TITLES.prizes);
    // (the way to the second page: the four worlds side by side, and what one brings there)
    const door = this.button("door", () => this.turn("more"),
      h("span", { class: "door-views", attrs: { "aria-hidden": "true" } }, ...WORLDS.map(({ id }) => h("i", { class: id }, h("span", { style: { "--face": FACES[id].color } }, glyph(FACES[id].glyph))))),
      h("span", { class: "door-says" },
        h("span", {}, h("b", {}, TITLES.more), h("small", {}, decks ? `${decks} deck${decks > 1 ? "s" : ""} à poser : tes mondes t’attendent` : "Gagne un deck, puis viens le poser ici")),
        h("em", {}, "Entrer", glyph("arrow"))));
    return [
      h("div", { class: "mine-line" }, prizes, mine),
      // (on the first page only, « Panique incendie » stands before « Mission »)
      step(1, "Gagne des decks", h("div", { class: "games" }, ...(["dungeon", "fire", "mission", "haul", "feast"] as const).map(square))),
      step(2, "Joue avec tes decks", door),
    ];
  }
  /** « Jeux d’arène »: the persistent worlds first, then the other games. */
  private more(): Node[] {
    const won = allWon(), decks = this.won, apart: readonly ArenaGame[] = ["arena", "foundry", "rempart", "foyers"];
    const section = (title: string, says: string | null, body: HTMLElement) => h("section", { class: "home-step more" }, h("h2", {}, title), says ? h("p", { class: "lead" }, says) : null, body);
    const world = ({ id, says, decks: asks }: typeof WORLDS[number]) => {
      const { name, glyph: sign, color } = FACES[id], ready = id !== "bigmap" && fits(id, decks), totals = id === "bigmap" ? null : totalOf(id, won);
      const chip = id === "bigmap" ? h("em", { class: "soon" }, "En cours") : h("em", { class: ready ? "ready-deck" : "" }, glyph(ready ? "cards" : "lock"), ready ? "Ton deck est prêt" : `Deck ${asks}`);
      return this.button(`game realm ${id}`, () => id === "bigmap" ? this.act.side("bigmap", "normal") : this.show(id),
        h("i", { class: "sign", style: { "--face": color } }, glyph(sign)),
        h("span", { class: "realm-says" }, h("b", {}, name), h("small", {}, says),
          h("span", { class: "realm-foot" }, chip, totals?.sites ? h("span", { class: "sites" }, glyph("flag"), String(totals.sites)) : null)));
    };
    return [
      section("Mes arènes persistantes", "Des mondes qui restent : pose tes decks et reviens les faire grandir.", h("div", { class: "realms" }, ...WORLDS.map(world))),
      section("Les autres jeux", null, h("div", { class: "games plays" }, this.playTile("arena", won),
        ...ARENA_GAMES.filter((id) => !apart.includes(id)).map((id) => this.playTile(id, won)),
        this.tile(METRO.id, () => this.side(METRO), h("span", { class: "share" }, "Sans arène")))),
    ];
  }
  /** The card of a game, with its sign. */
  private tile(id: FaceId, press: () => void, ...under: Node[]): HTMLElement {
    const { name, glyph: sign, color } = FACES[id];
    return this.button(`game ${id}`, press, h("i", { class: "sign", style: { "--face": color } }, glyph(sign)), h("b", {}, name), ...under);
  }
  /** A game played in arenas: how many arenas and sites were won in it. */
  private playTile(id: ArenaGame, won: ReturnType<typeof allWon>): HTMLElement {
    const { arenas, sites } = totalOf(id, won);
    const figure = (sign: string, n: number, says: string) => h("span", { class: n ? "" : "none", attrs: { role: "img", "aria-label": `${n} ${says}` } }, glyph(sign), String(n));
    return this.tile(id, () => this.show(id), h("span", { class: "won-in" }, figure("cup", arenas, `arène${arenas > 1 ? "s" : ""} gagnée${arenas > 1 ? "s" : ""}`), figure("flag", sites, `site${sites > 1 ? "s" : ""} gagné${sites > 1 ? "s" : ""}`)));
  }
  /** A game apart: how to play it, then the level. */
  private side({ id, name, how }: SideAbout): void {
    const names: Record<Track, string> = { easy: "Facile", normal: "Normal", hard: "Difficile", "3d": "3D" };
    this.sheet(name,
      howList(how),
      h("div", { class: "levels four" }, ...([...LEVEL_IDS, "3d"] as Track[]).map((track) => {
        const best = bestOf(id, track);
        return this.button(track === "normal" ? "main" : "", () => (this.close(), this.act.side(id, track)), h("span", {}, names[track], h("small", {}, best ? `Record ${points(best)}` : "À jouer")));
      })));
  }
  /** « Les Mauvais Coups »: the arenas of « La Grande Arène », with how to play. */
  private city(): Node[] {
    return [...this.shelf.toPlay(), h("details", {}, h("summary", {}, "Comment jouer"), howToCity())];
  }
  /** « Jusqu’à l’aube »: the same page; an arena pressed there asks for its world only. */
  private horde(): Node[] {
    return [...this.shelf.toPlay(), h("details", {}, h("summary", {}, "Comment jouer"), howList(HORDE.how))];
  }
  /** « La Fonderie »: the same page; an arena pressed there asks for its world only. */
  private foundry(): Node[] {
    const scored = Object.values(factories()).sort((a, b) => b.score - a.score).slice(0, 3);
    const world = (site: string) => Array.from({ length: ARENA_WORLDS }, (_, i) => i + 1).find((n) => siteOf(n).id === site);
    // (the scores stand high, under the surprise: seen without scrolling)
    const [surprise, ...mine] = this.shelf.toPlay();
    return [surprise,
      ...(scored.length ? [h("h2", {}, "Mes usines"), ...scored.map((s) => h("p", { class: "factory" }, h("b", {}, String(s.score)), h("span", {}, `${s.name}${world(s.site) ? ` · monde ${world(s.site)}` : ""}`, h("small", {}, factorySaid(s)))))] : []),
      ...mine,
      h("details", {}, h("summary", {}, "Comment jouer"), howList(FOUNDRY.how))];
  }
  /** « Le Rempart » and « Les Foyers »: the page of « La Fonderie », with their own best games. */
  private linked({ id, how }: SideAbout, title: string): Node[] {
    const runs = bestRuns(id).slice(0, 3), [surprise, ...mine] = this.shelf.toPlay();
    const world = (site: string) => Array.from({ length: ARENA_WORLDS }, (_, i) => i + 1).find((n) => siteOf(n).id === site);
    return [surprise,
      ...(runs.length ? [h("h2", {}, title), ...runs.map((r) => h("p", { class: "factory" }, h("b", {}, points(r.score)), h("span", {}, `${r.name}${world(r.site) ? ` · monde ${world(r.site)}` : ""}`, h("small", {}, r.says))))] : []),
      ...mine, h("details", {}, h("summary", {}, "Comment jouer"), howList(how))];
  }
  /** The best score of an arena in a linked game, all worlds together. */
  private recordNote(game: ArenaGame, id: string): string | undefined {
    const best = this.bestIn(game, { id, best: {} });
    return best ? `Record ${points(best)}` : undefined;
  }
  /** The games won and the difficulties won there in « Les Mauvais Coups ». */
  private cityShown(id: string): Pick<ArenaSave, "wins" | "medals"> {
    const runs = Object.entries(this.progress.cityRuns(id)) as [Level, CityRun][];
    return { wins: runs.reduce((n, [, r]) => n + r.wins, 0), medals: runs.filter(([, r]) => r.wins).map(([t]) => t) };
  }
  /** The best score of an arena in a game; 0: none. */
  private bestIn(game: ArenaGame, { id, best }: Pick<ArenaSave, "id" | "best">): number {
    const base = id.split("~")[0];
    if (game === "arena") return Math.max(0, ...Object.values(best));
    if (game === "city") return Math.max(0, ...Object.values(this.progress.cityRuns(id)).map((r) => r.score));
    if (game === "horde" || game === "rempart" || game === "foyers") return arenaBest(game, base);
    return Math.max(0, ...Object.values(factories()).filter((s) => s.arena.split("~")[0] === base).map((s) => s.score));
  }
  /** First choose the game: its sign, its name, the sites won there with this arena and its best score. From the page of a linked game, that game alone, told and not chosen. */
  private gameTiles(save: ArenaSave): HTMLElement {
    const won = allWon(), only = isLinked(this.game) ? this.game : undefined;
    return h("div", { class: "play-in", attrs: { role: "group", "aria-label": only ? "Jeu" : "Choisis le jeu" } }, ...(only ? [only] : ARENA_GAMES).map((game) => {
      const { name, glyph: sign, color } = FACES[game], on = game === this.sheetGame, n = wonSites(game, save, won).length, best = this.bestIn(game, save);
      const lacks = this.lacksDeck(game, save);
      const inside = [h("i", { class: "sign" }, glyph(lacks ? "lock" : sign)), h("b", {}, name),
        h("span", { class: n ? "sites" : "sites none" }, glyph("flag"), `${n}/${ARENA_WORLDS}`), h("small", {}, lacks ? "Deck manquant" : best ? `Record ${points(best)}` : "Pas de record")];
      if (only) return h("div", { class: "only", style: { "--face": color } }, ...inside);
      const b = this.button(`${on ? "on" : ""}${lacks ? " shut" : ""}`, () => lacks ? this.toast(lacks) : (this.sheetGame = game, this.night(save)), ...inside);
      return b.style.setProperty("--face", color), b.setAttribute("aria-pressed", String(on)), b.setAttribute("aria-label", `${name} : ${n} site${n > 1 ? "s" : ""} gagné${n > 1 ? "s" : ""} sur ${ARENA_WORLDS}, ${best ? `record ${points(best)}` : "pas de record"}`), b;
    }));
  }
  /** What is said where a linked game lacks the deck it lives on; undefined: it is there. */
  private lacksDeck(game: string | null | undefined, save: ArenaSave): string | undefined {
    return isLinked(game) && !fits(game, save.decks) ? LACKS[game] : undefined;
  }
  /** What the decks bring to the game chosen, as the things they are. */
  private brings(save: ArenaSave): Node {
    const game = this.sheetGame, decks = h("div", { class: "decks-of" }, ...save.decks.map(deckOf));
    const title = h("h2", {}, "Ce que tes decks apportent");
    if (game === "foundry" || game === "rempart" || game === "foyers") return h("section", { class: "brings-in" }, h("h2", {}, "Sur La Grande Carte"), flowsRow(game, save, true), title, decks, h("p", { class: "note" }, SIDE_SAYS[game]!.brings));
    let things: Pick<Item, "kind" | "name">[];
    if (game === "arena") things = [...new Map(itemsIn(save).map((c) => [c.item.key, c.item])).values()];
    else things = [...openIn(game, save)].map(([id, { item }]) => ({ kind: item.kind, name: opensOf(item).find((l) => l.game === game && l.id === id)?.name ?? item.name }));
    return h("section", { class: "brings-in" }, title, decks, things.length
      ? h("ul", { class: "things" }, ...things.slice(0, THINGS).map((t) => h("li", {}, itemBadge(t), h("span", {}, t.name))), things.length > THINGS ? h("li", { class: "more" }, `+${things.length - THINGS}`) : null)
      : h("p", { class: "note" }, "Aucun bonus : aucun de ces bâtiments n’en ouvre ici."));
  }
  /** « Jusqu’à l’aube »: from above or in 3D (kept from one visit to the next), then the level. */
  private nightChoice(save: ArenaSave): { track: Track; third: boolean; tiles: Node[] } {
    const third = readLocal(HORDE_VIEW).view === "3d";
    const level = this.hordeLevel?.id === save.id ? this.hordeLevel.level : save.level ?? "normal";
    const tile = (look: string, on: boolean, press: () => void, sign: Node, name: string, says?: string) => {
      const b = this.button(`${look}${on ? " on" : ""}`, press, sign, h("span", {}, name, says ? h("small", {}, says) : null));
      return b.setAttribute("aria-pressed", String(on)), b;
    };
    const view = (id: "top" | "3d", sign: string, name: string) => tile("", third === (id === "3d"), () => (writeLocal(HORDE_VIEW, { view: id }), this.night(save)), glyph(sign), name);
    return {
      track: level, third,
      tiles: [
        h("div", { class: "views-of", attrs: { role: "group", "aria-label": "Vue" } }, view("top", "grid", "Vue de haut"), view("3d", "eye", "3D")),
        h("div", { class: "levels-of", attrs: { role: "group", "aria-label": "Difficulté" } }, ...AXES[0].all.map((o) => {
          const id = o.id as Level;
          return tile("", id === level, () => (this.hordeLevel = { id: save.id, level: id }, this.night(save)), picture(id), o.name);
        })),
      ],
    };
  }
  /** All of an arena: the game it is played in, its world, the level, then the night begins; what its decks bring; where one builds, what else can be done with it. */
  night(save: ArenaSave): void {
    const game = this.sheetGame, kept = this.arenas.list().some((o) => o.id === save.id);
    const about = (there: ArenaSave) => h("div", { class: "about" }, h("span", {}, picture(sizeOfSave(save)), SIZE_NAMES[sizeOfSave(save)]), h("span", {}, picture(there.relief === "gentle" ? "flat" : there.relief), RELIEFS.find((r) => r.id === there.relief)?.name ?? "Plat"));
    const acts = this.game === "mine" ? ownActs(save, this.menu, this.arenas, this.act) : kept ? [h("div", { class: "row" }, removeAct(save, this.menu, this.arenas))] : [];
    // (not built to the end: there is nothing to play yet)
    if (!save.complete) return this.sheet(save.name, about(this.inWorld(save)), this.brings(save), ...acts);
    const there = this.inWorld(save), world = this.arenaWorlds(save, () => this.night(save));
    if (isSideArena(game)) {
      const { track, third, tiles } = game === "horde" ? this.nightChoice(save) : { track: "normal" as const, third: false, tiles: [] };
      const play = this.button("main go", () => (this.close(), this.act.side(game, track, this.inWorld(save), third)), glyph("play"), h("span", {}, `${SIDE_SAYS[game]?.play ?? "Jouer"} le monde ${this.arenaWorld}`)), lacks = this.lacksDeck(game, save);
      play.disabled = !!lacks;
      return this.sheet(save.name, about(there), this.gameTiles(save), world, ...tiles, lacks ? h("p", { class: "missing" }, lacks) : null, play, this.brings(save), ...acts);
    }
    // (a surprise not grown yet: it may be grown ahead, in the world shown)
    if (!save.blocks.length) this.act.prepare(there, game === "city" || undefined);
    const names: Record<Level, string> = { easy: "Facile", normal: "Normal", hard: "Difficile" };
    const city = game === "city", runs = city ? this.progress.cityRuns(save.id) : null, shown = city ? this.cityShown(save.id) : save;
    const record = (l: Track) => runs ? l === "3d" ? undefined : runs[l]?.score : save.best[l], won = Object.values(runs ?? {}).reduce((n, r) => n + r.wins, 0), tried = Object.values(runs ?? {}).reduce((n, r) => n + r.plays, 0);
    // (« Les Mauvais Coups » is always in 3D: the levels only, no « 3D » apart. Every level can be played; the one it was
    // thrown at, or « Normal », stands out)
    const levels: readonly Track[] = city ? LEVEL_IDS : [...LEVEL_IDS, "3d"], top: Track = !city && save.third ? "3d" : save.level ?? "normal", lacks = lacksOf(save, this.progress), shut = lacks.length > 0;
    this.sheet(save.name, about(there), this.gameTiles(save), world,
      h("div", { class: `levels${city ? "" : " four"}` }, ...levels.map((level) => {
        const b: HTMLButtonElement = this.button(shut ? "shut" : level === top ? "main" : "", () => shut ? (this.refuse(b), this.toast("Gagne d’abord les étoiles qui manquent")) : city ? this.act.city(there, level as Level) : this.act.playArena(there, level), shut ? glyph("lock") : level === "3d" ? glyph("eye") : picture(level),
          h("span", {}, level === "3d" ? "3D" : names[level], h("small", {}, shut ? "Fermé" : record(level) ? `Record ${points(record(level)!)}` : `Points ×${String(WORTH[level === "3d" ? "normal" : level]).replace(".", ",")}`)));
        return b;
      })),
      ...(shut ? this.lacking(lacks) : []),
      h("p", { class: "runs" }, medalsRow(shown, city), h("span", {}, runsOf(city ? { wins: won, losses: tried - won } : save))),
      this.brings(save),
      ...acts);
  }

  /** The world picked for the arenas, the same from one visit to the next. */
  private get arenaWorld(): number {
    const n = Number(readLocal(ARENA_WORLD).n);
    return Number.isInteger(n) && n >= 1 && n <= ARENA_WORLDS ? n : 1;
  }
  /**
   * An arena in that world: its site. A surprise, and any arena of « Jusqu’à l’aube », also takes the world's own streets and
   * relief (a surprise under its own id for each world); a saved arena keeps them, and so its buildings.
   */
  private inWorld(save: ArenaSave): ArenaSave {
    const n = this.arenaWorld, site = siteOf(n).id, kept = this.arenas.list().some((a) => a.id === save.id);
    if (kept && !isSideArena(this.sheetGame)) return { ...save, site };
    return { ...arenaInWorld(save, n), ...(!kept && { id: `${save.id}~w${n}` }) };
  }
  /** The worlds of an arena, as those of a place: the chosen one and its site, arrows, and all of them in one line. */
  private arenaWorlds(save: ArenaSave, then: () => void): HTMLElement {
    const won = wonSites(this.sheetGame, save), world = this.arenaWorld, go = (n: number) => (writeLocal(ARENA_WORLD, { n }), then());
    const arrow = (look: string, label: string, n: number) => {
      const b = this.button(`sq ${look}`, () => go(n), glyph("arrow"));
      return b.setAttribute("aria-label", label), b.disabled = n < 1 || n > ARENA_WORLDS, b;
    };
    const grid = h("div", { class: "world-grid" }, ...Array.from({ length: ARENA_WORLDS }, (_, i) => {
      const n = i + 1, beaten = won.includes(siteOf(n).id), b = this.button(`${beaten ? "won" : ""}${n === world ? " on" : ""}`, () => go(n), String(n));
      return b.setAttribute("aria-label", `Monde ${n} : ${siteOf(n).name}${beaten ? ", gagné" : ""}`), b.setAttribute("aria-pressed", String(n === world)), b;
    }));
    this.centres(grid);
    // (a linked game: its ground is that of its deck, whatever the world)
    const own = isLinked(this.sheetGame) ? groundFor(this.sheetGame, save.decks) : undefined, place = own ? `Sol : ${DECKS[own.deck].name}` : siteOf(world).name;
    return h("section", { class: "worlds" },
      h("div", { class: "world-at" }, arrow("", "Monde précédent", world - 1), h("div", {}, h("b", {}, `Monde ${world}`), h("small", { class: won.includes(siteOf(world).id) ? "won" : "" }, `${place}${won.includes(siteOf(world).id) ? " · gagné" : ""}`)), arrow("after", "Monde suivant", world + 1)),
      grid);
  }
  /** The chosen world of a line is centred once it is in the page; the sheet does not move up or down. */
  private centres(grid: HTMLElement): void {
    requestAnimationFrame(() => {
      const on = grid.querySelector<HTMLElement>(".on");
      if (!on) return;
      const c = on.getBoundingClientRect(), t = grid.getBoundingClientRect();
      grid.scrollLeft += c.left + c.width / 2 - (t.left + t.width / 2);
    });
  }

  /** What is still to be won to play an arena: a press leads there. */
  private lacking(decks: { deck: DeckId; stars: number }[]): Node[] {
    return [
      h("p", { class: "missing" }, "Pour y jouer, gagne ces étoiles :"),
      ...decks.map(({ deck, stars }) => {
        const b = this.button("to-win", () => this.shelf.shows(deck), glyph(GAME_SIGNS[DECKS[deck].game].glyph), h("span", {}, DECKS[deck].name), starRow((1 << stars) - 1));
        return b.style.setProperty("--sign", GAME_SIGNS[DECKS[deck].game].color), b;
      }),
    ];
  }

  // ---- the way one plays
  /** The choice as it holds in a game: every difficulty is open, « 3D » where the game has it. */
  private of = (game: PlayedId): Choice => ({ ...this.pick, relief: "rough", size: "medium", third: this.pick.third && offers3D(game) ? true : undefined });
  /** What opens a place: one win at the one before, in any way. */
  private opening(p: Place): string {
    return `Gagne un monde de « ${placesOf(p.game)[p.rank - 1].name} »`;
  }
  /** Whether one chooses between day and night there: a dungeon has none, a feast is by night. */
  private timed = (game: PlayedId): boolean => game !== "dungeon" && game !== "feast";
  /** Another choice: kept, and all that shows it drawn again where it was. */
  private set(more: Partial<Choice>, then: () => void): void {
    this.pick = { ...this.pick, ...more }, this.act.keep(this.pick);
    const at = this.body.scrollTop, low = this.sheetEl.firstElementChild?.scrollTop ?? 0;
    this.draw(), this.body.scrollTop = at, then();
    if (this.sheetEl.firstElementChild) this.sheetEl.firstElementChild.scrollTop = low;
  }
  /** What is chosen, always in sight over the places: every difficulty (and « 3D » where it is), each with the age reached and the games played and lost; then « Moment ». */
  private chips(game: PlayedId): Node[] {
    const now = this.of(game), { progress } = this, all = placesOf(game);
    const tier = (name: string, icon: Node, track: Track, on: boolean, more: Partial<Choice>): HTMLElement => {
      const age = all.filter((p) => !progress.shut(p)).at(-1)!.rank + 1, { played, lost } = progress.triesOf(game, track);
      const b = this.button(`tier${on ? " on" : ""}`, () => this.set(more, () => {}), icon, h("span", {}, name), h("small", {}, `Âge ${age}`), h("small", {}, `${played} jouées`), h("small", {}, `${lost} ratées`));
      b.setAttribute("aria-pressed", String(on)), b.setAttribute("aria-label", `${name} : âge ${age}, ${played} jouées, ${lost} ratées`);
      return b;
    };
    const levels = AXES[0].all.map((o) => { const level = o.id as Level; return tier(o.name, picture(o.id), level, !now.third && now.level === level, { level, third: undefined }); });
    const threeD = offers3D(game) ? [tier("3D", glyph("eye"), "3d", !!now.third, { level: "normal", third: true })] : [];
    const name = TIMES.find((t) => t.id === now.time)!.name;
    const moment = this.timed(game) ? this.button("chip", () => this.set({ time: now.time === "day" ? "night" : "day" }, () => {}), picture(now.time), h("span", {}, h("small", {}, "Moment"), name)) : null;
    moment?.setAttribute("aria-label", `Moment : ${name}. Changer`);
    return [h("div", { class: "levels", attrs: { role: "group", "aria-label": "Difficulté" } }, ...levels, ...threeD), ...(moment ? [moment] : [])];
  }
  /** The difficulty of a place, one press each: the badges it has, the « 3D » one with them. */
  private board(game: PlayedId, place: Place, then: () => void): HTMLElement {
    const now = this.of(game), { progress } = this, third = offers3D(game);
    return h("div", { class: "board" }, ...AXES.slice(0, 1).map((axis, a) => h("div", { class: third ? "line four" : "line", attrs: { role: "group", "aria-label": axis.name } }, h("small", {}, glyph(axis.glyph), axis.name),
      ...axis.all.map((o, i) => {
        const bit = bitOf(a, i), has = !!(progress.badgesAt(place.id) & bit), on = now[axis.id] === o.id && !now.third;
        const b = this.button(`tile tint${i + 1}${on ? " on" : ""}${has ? " has" : ""}`, () => this.set({ [axis.id]: o.id, third: undefined }, then),
          picture(o.id), h("span", {}, o.name), h("em", {}, has ? glyph("check") : null));
        b.setAttribute("aria-pressed", String(on)), b.setAttribute("aria-label", `${axis.name} : ${o.name}, ${has ? "badge gagné" : "badge à gagner"}`);
        return b;
      }),
      ...(third ? [this.threeD(game, place, then)] : []))));
  }
  /** The « 3D » tile of a game in IN_3D: its own badge, the camera behind the hero; it plays the rules of normal. */
  private threeD(game: PlayedId, place: Place, then: () => void): HTMLElement {
    const { progress } = this, on = !!this.of(game).third, has = !!(progress.badgesAt(place.id) & THIRD);
    const b = this.button(`tile tint4${on ? " on" : ""}${has ? " has" : ""}`, () => this.set({ level: "normal", third: true }, then), glyph("eye"), h("span", {}, "3D"), h("em", {}, has ? glyph("check") : null));
    b.setAttribute("aria-pressed", String(on)), b.setAttribute("aria-label", `Difficulté : 3D, ${has ? "badge gagné" : "badge à gagner"}`);
    return b;
  }
  /** On a card: the badges, axis by axis, then those of the worlds won; the difficulty one plays is ringed. */
  private marks(p: Place): HTMLElement {
    const bits = this.progress.badgesAt(p.id), now = this.of(p.game);
    return h("span", { class: "marks", attrs: { role: "img", "aria-label": `${countOf(bits)} badges sur ${EACH}` } }, ...AXES.map((axis, a) =>
      h("span", {}, glyph(axis.glyph), ...axis.all.map((o, i) => h("i", { class: `tint${i + 1}${bits & bitAt(a, o.id) ? " has" : ""}${a === 0 && now[axis.id] === o.id ? " on" : ""}` })))),
      h("span", {}, glyph("cup"), ...MANY.map((_, i) => h("i", { class: `tint${i + 1}${bits & bitOf(3, i) ? " has" : ""}` }))),
      ...(offers3D(p.game) ? [h("span", {}, glyph("eye"), h("i", { class: `tint4${bits & THIRD ? " has" : ""}` }))] : []));
  }

  /** The path of a game: its places, those that are shut with what opens them. */
  private path(game: PlayedId): Node[] {
    const { progress } = this, all = placesOf(game), track: Track = trackOf(this.of(game)), next = progress.next(game, track), locked = all.find((p) => progress.shut(p));
    const opens = locked ? this.opening(locked) : "Tous les lieux sont ouverts", each = EACH + (offers3D(game) ? 1 : 0);
    return [
      h("p", { class: "goal" }, progress.all ? "Tout est débloqué" : opens, h("b", {}, `${progress.badges(game)} badges sur ${placesOf(game).length * each}`)),
      h("div", { class: "cards" }, ...all.map((p) => {
        const shut = progress.shut(p), won = progress.wonWorlds(p.id), stars = progress.of(p.id).stars, full = countOf(progress.badgesAt(p.id)) >= each, tier = progress.tierOf(p.id);
        const el = this.button(`card${shut ? " shut" : p === next ? " now" : ""}${full ? " full" : ""}`, () => shut ? (this.refuse(el), this.toast(this.opening(p))) : this.open(p),
          h("span", { class: "view" }, image(p.id), h("em", {}, String(p.rank + 1)),
            shut ? h("span", { class: "bolt" }, glyph("lock")) : null,
            shut ? null : trophySign(won),
            progress.kept.relics.includes(p.id) ? h("i", { class: "coin gem" }, glyph("gem")) : null),
          h("b", {}, p.name), shut ? h("small", {}, "Fermé") : starRow(stars),
          shut || tier === "shut" ? null : h("small", { class: `deck-tier ${tier}` }, `Deck ${TIER_NAMES[tier].toLowerCase()}`), shut ? null : this.marks(p));
        return el;
      })),
    ];
  }
  /** It is shut: it shakes its head. */
  private refuse(el: HTMLElement): void {
    el.classList.remove("no"), void el.offsetWidth, el.classList.add("no"), this.act.tell("empty");
  }

  /** What was won: medals, trophies, relics. */
  private prizes(): Node[] {
    const { progress } = this, { kept } = progress;
    return [
      h("h2", {}, `Badges ${progress.badges()} / ${PLACES.length * EACH}`),
      h("div", { class: "board" }, ...AXES.map((axis, a) => h("div", { class: "line" }, h("small", {}, glyph(axis.glyph), axis.name), ...axis.all.map((o, i) => h("div", { class: `tile has tint${i + 1}` }, picture(o.id), h("span", {}, o.name), h("em", { class: "much" }, `${PLACES.filter((p) => progress.badgesAt(p.id) & bitAt(a, o.id)).length}/${PLACES.length}`))))),
        h("div", { class: "line" }, h("small", {}, glyph("cup"), "Mondes gagnés"), ...MANY.map((n, i) => h("div", { class: `tile has tint${i + 1}` }, glyph("cup"), h("span", {}, `${n} monde${n > 1 ? "s" : ""}`), h("em", { class: "much" }, `${PLACES.filter((p) => progress.badgesAt(p.id) & bitOf(3, i)).length}/${PLACES.length}`))))),
      h("h2", {}, "Trophées"),
      h("div", { class: "trophies" }, ...TROPHIES.map((t) => {
        const tier = kept.trophies[t.id] ?? 0, now = t.now(progress), goal = t.tiers[Math.min(2, tier)];
        return h("div", { class: `trophy tier${tier}` }, h("i", { class: "badge" }, glyph(t.glyph)), h("div", {}, h("b", {}, t.name), h("small", {}, tier > 2 ? "Terminé" : t.says(goal)), h("div", { class: "meter" }, h("i", { style: { width: `${Math.min(1, now / goal) * 100}%` } }))), h("small", { class: "much" }, tier > 2 ? "" : `${Math.min(now, goal)}/${goal}`));
      })),
      h("h2", {}, `Reliques ${kept.relics.length} / ${RELICS.length}`),
      h("p", { class: "note" }, "Une par lieu, bien cachée. En jeu, la gemme se remplit quand tu approches."),
      h("div", { class: "relics" }, ...RELICS.map((p) => {
        const has = kept.relics.includes(p.id);
        return h("div", { class: `${p.game}${has ? " has" : ""}`, title: has ? p.name : "À trouver", attrs: { role: "img", "aria-label": has ? `Relique de ${p.name}` : "Relique à trouver" } }, glyph("gem"));
      })),
    ];
  }

  // ---- the sheets
  private sheet(title: string, ...inside: (Node | null)[]): void {
    const shut = this.button("sq", () => this.dismiss(), glyph("close")), fresh = this.sheetEl.hidden;
    shut.setAttribute("aria-label", "Fermer");
    // (drawn again over itself, a sheet stays where it was)
    const was = this.sheetEl.firstElementChild, low = was?.getAttribute("aria-label") === title ? was.scrollTop : 0;
    this.sheetEl.replaceChildren(h("section", { class: `sheet${fresh ? " rises" : ""}`, attrs: { role: "dialog", "aria-label": title } }, h("div", { class: "head" }, h("h1", {}, title), shut), ...inside));
    this.sheetEl.hidden = false, this.sheetEl.firstElementChild!.scrollTop = low;
  }
  private close(): void {
    this.sheetEl.hidden = true, this.sure = false, this.beneath = null, this.sheetEl.replaceChildren();
  }
  private dismiss(): void {
    const back = this.beneath;
    this.close(), back?.();
  }
  toast(...inside: (Node | string)[]): void {
    const el = h("div", { class: "toast", attrs: { role: "status" } }, ...inside);
    this.el.append(el), setTimeout(() => el.remove(), 2600);
  }

  /** A place, before it is played: on the first of its worlds that is not won yet. */
  open(place: Place): void {
    this.world = this.progress.nextWorld(place.id), this.allWorlds = false, this.place(place);
  }
  private place(place: Place): void {
    const { progress } = this, { game } = place, pick = this.of(game), stars = progress.of(place.id).stars, shut = progress.shut(place);
    const list = this.listed(place);
    const play = this.button(`main go ${game}${shut ? " shut" : ""}`, () => shut ? (this.refuse(play), this.toast(this.opening(place))) : this.act.play(place, { ...pick, ...worldOf(place.id, this.world), world: this.world }),
      glyph(shut ? "lock" : "play"), h("span", {}, `Jouer le monde ${this.world}`, h("small", {}, shut ? "Fermé" : `Points ×${String(WORTH[pick.level]).replace(".", ",")}`)));
    this.sheet(place.name,
      h("div", { class: "cover" }, image(place.id), h("span", {}, `Âge ${place.age}`), h("p", {}, place.says)),
      this.deckLine(place),
      h("ul", { class: "asks" }, ...askedOf(game, place.rank).map((says, i) => h("li", { class: stars >> i & 1 ? "sure" : "" }, glyph("star"), h("span", {}, says)))),
      this.board(game, place, () => this.place(place)),
      this.worldsOf(place, list),
      this.marks(place),
      play);
  }
  /** The worlds listed on the sheet; the chosen one moves to the next listed one if it is not among them. */
  private listed(place: Place): number[] {
    const { progress } = this, dif = trackOf(this.of(place.game)), list = shownWorlds(progress.runsIn(place.id, dif), this.allWorlds);
    if (!progress.worldOpen(place.id, this.world)) this.world = progress.frontier(place.id);
    if (!list.includes(this.world)) this.world = list.find((n) => n > this.world) ?? list.at(-1) ?? 1;
    return list;
  }
  /** Its worlds on the current difficulty: how many were won, the one that is chosen with arrows to the open listed ones beside it, and the listed ones in one line, the chosen one in the middle; the locked ones show a lock. */
  private worldsOf(place: Place, list: number[]): HTMLElement {
    const { progress, world } = this, dif = trackOf(this.of(place.game)), id = place.id, won = progress.worldsWon(id, dif), tried = progress.worldsPlayed(id, dif);
    const go = (n: number) => { this.world = Math.max(1, n), this.set({}, () => this.place(place)); };
    const open = (n: number) => progress.worldOpen(id, n), wonHere = progress.worldWon(id, world, dif), lostHere = !wonHere && progress.worldPlayed(id, world, dif), w = worldOf(id, world);
    const says = wonHere ? "Gagné ici" : lostHere ? "Raté ici" : "Pas encore joué ici";
    const arrow = (look: string, label: string, n: number | undefined) => {
      const b = this.button(`sq ${look}`, () => n !== undefined && go(n), glyph("arrow"));
      return b.setAttribute("aria-label", label), b.disabled = n === undefined, b;
    };
    const toggle = this.button("world-title", () => (this.allWorlds = !this.allWorlds, this.set({}, () => this.place(place))),
      h("b", {}, `Monde ${world}`), h("small", {}, this.allWorlds ? "Voir seulement ceux à gagner" : "Voir tous les mondes"));
    toggle.setAttribute("aria-pressed", String(this.allWorlds));
    const cell = (n: number): HTMLElement => {
      const ok = open(n), state = progress.worldWon(id, n, dif) ? "won" : progress.worldPlayed(id, n, dif) ? "lost" : "";
      const b: HTMLElement = this.button(`${ok ? state : "locked"}${n === world ? " on" : ""}`, () => ok ? go(n) : (this.refuse(b), this.toast(`Gagne d’abord le monde ${progress.frontier(id)}`)), ok ? String(n) : glyph("lock"));
      b.dataset.n = String(n), b.dataset.open = String(ok);
      return b.setAttribute("aria-label", `Monde ${n} : ${!ok ? "verrouillé" : state === "won" ? "gagné" : state === "lost" ? "raté" : "pas encore joué"}`), b.setAttribute("aria-pressed", String(n === world)), b;
    };
    const grid = h("div", { class: "world-grid" }, ...list.map(cell));
    this.centres(grid);
    // (what settles near the middle is chosen, if it is open; a programmatic centring picks the same world, so it stops there)
    let settle = 0;
    grid.addEventListener("scroll", () => {
      clearTimeout(settle);
      settle = setTimeout(() => {
        if (!grid.isConnected) return;
        const t = grid.getBoundingClientRect(), mid = t.left + t.width / 2;
        let near: HTMLElement | undefined, gap = Infinity;
        for (const b of grid.querySelectorAll<HTMLElement>("button")) {
          if (b.dataset.open !== "true") continue;
          const r = b.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid);
          if (d < gap) gap = d, near = b;
        }
        const n = Number(near?.dataset.n);
        if (n && n !== this.world) go(n);
      }, 140);
    });
    grid.addEventListener("wheel", (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault(), grid.scrollLeft += e.deltaY;
    }, { passive: false });
    const before = list.filter((n) => n < world && open(n)).at(-1), after = list.find((n) => n > world && open(n));
    return h("section", { class: "worlds" },
      h("h2", {}, won ? `${won} monde${won > 1 ? "s" : ""} gagné${won > 1 ? "s" : ""} sur ${tried} joué${tried > 1 ? "s" : ""}` : "Aucun monde gagné"),
      h("div", { class: "world-at" }, arrow("", "Monde précédent", before),
        h("div", {}, toggle, h("small", {}, `${SIZES.find((o) => o.id === w.size)!.name} · ${RELIEFS.find((o) => o.id === w.relief)!.name}`), h("small", { class: wonHere ? "won" : lostHere ? "lost" : "" }, says)),
        arrow("after", "Monde suivant", after)),
      grid);
  }

  /** The deck of a place on that way: its tier, or how it is won. */
  private deckLine({ id }: Place): HTMLElement {
    const { name, game } = DECKS[id], tier = this.progress.tierOf(id);
    return h("p", { class: `deck-line ${tier}`, style: { "--sign": GAME_SIGNS[game].color } }, glyph(GAME_SIGNS[game].glyph),
      h("span", {}, tier === "shut" ? `Une étoile ici : le deck « ${name} »` : `Deck ${TIER_NAMES[tier].toLowerCase()} « ${name} »`, h("small", {}, "Gagné une fois, c’est pour de bon")));
  }

  /** The player: its level and its clothes. */
  private profile(): void {
    const { progress } = this, { xp } = progress.kept, { level } = levelOf(xp), mine = progress.outfits(), worn = progress.outfit;
    this.sheet(titleOf(level),
      xpBar(xp, xp),
      h("div", { class: "coins" }, ...([["cup", progress.count("wins"), "Victoires"], ["star", progress.stars(), "Étoiles"], ["gem", progress.kept.relics.length, "Reliques"]] as const).map(([sign, n, says]) => h("div", {}, glyph(sign), h("b", {}, String(n)), h("small", {}, says)))),
      h("h2", {}, "Tenues"),
      h("div", { class: "outfits" }, ...OUTFITS.map((o) => {
        const has = mine.includes(o), b = this.button(`${o === worn ? "on" : ""}${has ? "" : " shut"}`, () => has ? (progress.wear(o.id), this.act.dress(o), this.profile()) : this.refuse(b), h("i", { style: { background: o.top ?? "#7d7a5c", "border-bottom-color": o.legs ?? "#3d5a80" } }, has ? null : glyph("lock")), h("span", {}, o.name), has ? null : h("small", {}, `Niveau ${o.from}`));
        return b;
      })));
  }

  private config(): void {
    const { settings, progress } = this, toggle = (sign: string, name: string, says: string, on: boolean, set: (on: boolean) => void) => {
      const b = this.button(`switch${on ? " on" : ""}`, () => (set(!on), this.draw(), this.config()), glyph(sign), h("span", {}, name, h("small", {}, says)), h("i", {}));
      b.setAttribute("role", "switch"), b.setAttribute("aria-checked", String(on));
      return b;
    };
    const { definition } = settings, r = definition.palette ? artRatio(definition.ratio, devicePixelRatio) : drawnRatio(definition, devicePixelRatio);
    this.sheet("Réglages",
      toggle(settings.sound ? "sound" : "mute", "Sons et vibrations", "Dans les jeux et les menus", settings.sound, (on) => (settings.sound = on, this.act.sound(on))),
      toggle("flame", "Effets", "Fumée de chantier, écran qui tremble, feux d’artifice", settings.effects, (on) => (settings.effects = on, this.act.effects(on))),
      toggle("eye", "Beau rendu en 3e personne", "Bords lissés et ombres douces. À couper si le téléphone rame", settings.fine, (on) => (settings.fine = on, this.act.fine(on))),
      toggle("lock", "Tout débloquer", "Ouvre tous les lieux, le difficile et les tenues. Ta progression ne change pas", progress.all, (on) => (progress.all = on, this.shelf.renew(), this.act.all(on))),
      h("h2", {}, "Qualité de l’image"),
      h("div", { class: "fills fine" }, ...DEFINITIONS.toReversed().map((d) => {
        const b = this.button(d.id === definition.id ? "on" : "", () => (settings.definition = d, this.act.define(d), this.config()), h("span", {}, d.name));
        b.disabled = !isSeen(d, devicePixelRatio), b.setAttribute("aria-pressed", String(d.id === definition.id));
        return b;
      })),
      h("p", { class: "note" }, `${SAYS[definition.id]} · ${Math.round(innerWidth * r)} × ${Math.round(innerHeight * r)} points`),
      this.button(`danger${this.sure ? " sure" : ""}`, () => {
        if (!this.sure) return this.sure = true, this.config();
        progress.clear(), this.arenas.clear(), this.act.dress(progress.outfit), this.close(), this.draw(), this.toast("Progression effacée");
      }, glyph("trash"), h("span", {}, this.sure ? "Tout effacer, pour de bon ?" : "Effacer ma progression")));
  }
}
