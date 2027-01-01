/// <reference lib="dom" />
/**
 * The menus, as those of a game for a phone: three pages with their tabs at the bottom (play, challenges, trophies), the arenas to play and those to build, the
 * path of each game with the way it is played kept in sight over it (difficulty, ground, size, day or night), and sheets
 * that come from below for that way, a place, the player and the settings. The rules are in progress.ts, the badges in badges.ts.
 */
import { type Definition, DEFINITIONS, drawnRatio, isSeen } from "@iso-game/page/definition.ts";
import { h, readLocal, writeLocal } from "../../../../../libs/web/dom.ts";
import { glyph, points, starRow, xpBar } from "../ending.ts";
import { picture } from "../icons.ts";
import { artRatio } from "../pixels.ts";
import type { Event } from "../noise.ts";
import { type GameId, GAMES, offers3D, type Place, PLAYED, type PlayedId, PLACES, placesOf, RELICS } from "./places.ts";
import { BRINGS, Shelf } from "../decks/choose.ts";
import { medalsRow, type Menu, ownActs, removeAct, runsOf, SIZE_NAMES, trophySign } from "../decks/mine.ts";
import { DECKS } from "../decks/decks.ts";
import { GAME_SIGNS, TIER_NAMES } from "../decks/signs.ts";
import type { Level } from "../beasts/hero.ts";
import { lacksOf, topOf, wayOf } from "../decks/rights.ts";
import { howToCity } from "../howto.ts";
import { type ActionId, type ArenaSave, type DeckId, sizeOfSave } from "../decks/types.ts";
import type { Arenas } from "./arenas.ts";
import { AXES, bitAt, LEVEL_IDS, bitOf, MANY, RELIEFS, SIZES, THIRD, saysOfWay, countOf, EACH, type Way } from "./badges.ts";
import { ARENA_WORLDS, shownWorlds, siteOf, worldOf } from "./worlds.ts";
import { wonSites } from "./won.ts";
import { type CityRun, dayOf, levelOf, OUTFITS, type Outfit, type Progress, titleOf, type Track, trackOf, TROPHIES, WORTH } from "./progress.ts";
import { askedOf } from "./tally.ts";
import { HORDE } from "../horde/about.ts";
import { SIDES } from "../others/games.ts";
import { bestOf } from "../others/play.ts";
import type { SideAbout, SideId } from "../others/types.ts";

/** Where the last world picked for an arena is kept. */
const ARENA_WORLD = "demo-dungeon:arena-world";
/** How a game apart is played, one line by sign. */
const howList = (how: SideAbout["how"]): HTMLElement => h("ul", { class: "how" }, ...how.map(([sign, says, color]) => h("li", {}, h("i", { class: "badge", style: color ? { color } : {} }, glyph(sign)), h("span", {}, says))));
/** Where the menus are: one game, « Autres jeux » (the page of OTHER_GAMES), or the first page (null). */
type Stage = GameId | "others" | "horde" | null;
/** The page « Autres jeux »: its title and short text on the first page. */
const OTHERS = { title: "Autres jeux", says: "Des jeux à part" };
/** The games of the menus that « Autres jeux » lists, one square each; those of others/games.ts follow. */
const OTHER_GAMES: { game: GameId; sign: string }[] = [{ game: "city", sign: "mask" }];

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
  /** « Les Mauvais Coups » with this arena; « 3D »: level normal and `third`. */
  city(save: ArenaSave, level: Level, third: boolean): void;
  /** A game apart is played (others/). */
  /** `arena`: the one the night is played with. */
  side(id: SideId, track: Track, arena?: ArenaSave): void;
  /** A surprise is being composed: it may be grown ahead. */
  prepare(save: ArenaSave): void;
  /** The choice, to be kept. */
  keep(pick: Choice): void;
}
export interface Settings { definition: Definition; sound: boolean; effects: boolean; fine: boolean }
type Page = "play" | "quests" | "prizes";
const PAGES: [Page, string, string][] = [["play", "play", "Jouer"], ["quests", "calendar", "Défis"], ["prizes", "cup", "Trophées"]];
const SAYS: Record<Definition["id"], string> = { mini: "Très gros pixels", extra: "Gros pixels, couleurs de pixel art", light: "Pour un téléphone lent", middle: "Bon compromis", fine: "La plus nette" };

/** What a deck of each game puts to be taken in « Les Mauvais Coups ». */
const JOBS: Record<ActionId, string> = { dungeon: "Le butin d’une bande", mission: "Des coffres à crocheter", fire: "Des feux qui attirent les gendarmes", haul: "Des caisses lourdes à voler", feast: "Des maisons à cambrioler" };

const image = (id: string) => h("img", { src: `img/${id}.png`, alt: "", loading: "lazy", draggable: false });

export class App {
  readonly el = h("div", { class: "app" });
  private top = h("header", { class: "topbar" });
  /** The way one plays, over the path of a game. */
  private ways = h("div", { class: "ways", hidden: true });
  private body = h("main", { class: "page" });
  private tabs = h("nav", { class: "tabs" });
  private sheetEl = h("div", { class: "veil", hidden: true });
  private page: Page = "play";
  /** The path shown over the pages. */
  private game: Stage = null;
  /** Until it is pressed again, all is not lost. */
  private sure = false;
  /** The world the sheet of a place is on. */
  private world = 1;
  /** Whether the sheet lists every world, not only those still to win. */
  private allWorlds = false;
  /** The screens of « Ma belle arène ». */
  private shelf: Shelf;
  private menu: Menu;

  constructor(private progress: Progress, private arenas: Arenas, private pick: Choice, private settings: Settings, private act: AppActions) {
    this.shelf = new Shelf(this.menu = {
      button: (look, press, ...inside) => this.button(look, press, ...inside), sheet: (title, ...inside) => this.sheet(title, ...inside), close: () => this.close(),
      toast: (...inside) => this.toast(...inside), redraw: (top) => { const at = top ? 0 : this.body.scrollTop; this.draw(), this.body.scrollTop = at; },
    }, progress, arenas, {
      free: () => this.game === "horde", build: act.build, prepare: (save) => this.game !== "horde" && act.prepare(this.inWorld(save)), play: (save) => this.night(save), toBuild: () => this.show("mine"), shown: (a) => this.game === "city" ? this.cityShown(a.id) : this.game === "horde" ? {} : a,
      // a place that is shut only says what opens it
      open: (p, { level }, third) => {
        const track = trackOf({ level, third });
        if (progress.shut(p, track)) return this.toast(this.opening(p, track));
        act.keep(this.pick = { ...this.pick, level, third }), this.open(p);
      },
    });
    this.el.append(this.top, this.ways, this.body, this.tabs, this.sheetEl);
    this.sheetEl.addEventListener("click", (e) => e.target === this.sheetEl && this.close());
  }

  private get day(): string {
    return dayOf(new Date());
  }
  private button = (look: string, press: () => void, ...inside: (Node | string | null)[]) => h("button", { type: "button", class: look, onclick: () => (this.act.tell("tap"), press()) }, ...inside);

  /** The menus come back: where one left them, or the path of a game. */
  show(game: Stage = this.game): void {
    if (game !== this.game) this.shelf.reset();
    this.el.hidden = false, this.game = game, this.close(), this.draw(), this.body.scrollTop = 0;
    this.body.querySelector(".now")?.scrollIntoView({ block: "center" });
  }
  hide(): void {
    this.el.hidden = true, this.close();
  }
  /** One step back; false: there is none. */
  back(): boolean {
    if (!this.sheetEl.hidden) return this.close(), true;
    if (this.game === "mine" && this.shelf.back()) return true;
    if (this.game === "city" || this.game === "horde") return this.show("others"), true;
    if (this.game) return this.show(null), true;
    if (this.page !== "play") return this.page = "play", this.draw(), true;
    return false;
  }

  private draw(): void {
    const { progress, game } = this, all = game === "arena" || game === "mine" || game === "city" || game === "horde", others = game === "others", { level, had, of } = levelOf(progress.kept.xp);
    if (game) this.top.replaceChildren(
      this.button("sq", () => this.back(), glyph("arrow")),
      h("h1", {}, game === "mine" ? this.shelf.title : game === "others" ? OTHERS.title : game === "horde" ? HORDE.name : GAMES[game].name),
      ...(others ? [] : [h("span", { class: "purse" }, glyph(all ? "cards" : "star"), all ? `${PLACES.filter((p) => progress.tierOf(p.id) !== "shut").length} / ${PLACES.length}` : `${progress.stars(game)} / ${placesOf(game).length * 3}`)]));
    else {
      const ring = h("b", { class: "level ring", style: { "--had": `${had / of * 360}deg` } }, h("span", {}, String(level)));
      this.top.replaceChildren(
        this.button("me", () => this.profile(), ring, h("span", {}, titleOf(level), h("small", {}, `${had} / ${of} XP`))),
        h("span", { class: "purse" }, glyph("star"), String(progress.stars())),
        this.button("sq", () => this.config(), glyph("gear")));
    }
    for (const b of this.top.querySelectorAll(".sq")) b.setAttribute("aria-label", game ? "Retour" : "Réglages");
    this.el.dataset.game = game ?? "";
    this.tabs.hidden = !!game, this.ways.hidden = !game || all || others;
    if (game && game !== "arena" && game !== "mine" && game !== "city" && game !== "others" && game !== "horde") this.ways.replaceChildren(...this.chips(game));
    const waits = progress.waiting(this.day);
    this.tabs.replaceChildren(...PAGES.map(([id, sign, name]) => {
      const b = this.button(id === this.page ? "on" : "", () => (this.page = id, this.draw(), this.body.scrollTop = 0), glyph(sign), h("span", {}, name), id === "quests" && waits ? h("em", {}, String(waits)) : null);
      b.setAttribute("aria-current", id === this.page ? "page" : "false");
      return b;
    }));
    this.body.replaceChildren(h("div", { class: "col" }, ...(game === "arena" ? this.shelf.toPlay() : game === "mine" ? this.shelf.nodes() : game === "city" ? this.city() : game === "others" ? this.others() : game === "horde" ? this.horde() : game ? this.path(game) : this.page === "play" ? this.home() : this.page === "quests" ? this.quests() : this.prizes())));
  }

  /** The first page: the arenas, where all comes together, over the five games that win their decks. */
  private home(): Node[] {
    const { progress } = this, square = (id: PlayedId) => {
      const all = placesOf(id), won = all.filter((p) => progress.tierOf(p.id) !== "shut").length;
      return this.button(`game ${id}`, () => this.show(id),
        h("i", { class: "sign" }, glyph(id)), h("b", {}, GAMES[id].name), h("small", {}, GAMES[id].says),
        h("span", { class: "share" }, h("i", { class: "meter" }, h("i", { style: { width: `${won / all.length * 100}%` } })), glyph("cards"), `${won}/${all.length}`));
    };
    const decks = PLACES.filter((p) => progress.tierOf(p.id) !== "shut").length;
    return [
      h("section", { class: "front" },
        h("h1", {}, "La Grande Arène"), h("p", {}, "Tous les jeux en même temps"),
        h("div", { class: "row" },
          this.button("main go", () => this.show("arena"), glyph("play"), h("span", {}, "Jouer")))),
      h("h2", { class: "win" }, "Gagne des decks pour tes arènes", h("b", {}, glyph("cards"), `${decks}/${PLACES.length}`)),
      h("div", { class: "games" }, ...PLAYED.map(square), this.button("game mine", () => this.show("mine"),
        h("i", { class: "sign" }, glyph("hammer")), h("b", {}, GAMES.mine.name), h("small", {}, GAMES.mine.says),
        h("span", { class: "share" }, glyph("arena"), String(this.arenas.list().length)))),
      this.button("bonus others", () => this.show("others"), h("i", { class: "sign" }, glyph("play")), h("span", {}, h("b", {}, OTHERS.title), h("small", {}, OTHERS.says))),
    ];
  }
  /** « Autres jeux »: a square for each game of OTHER_GAMES, which opens its own page, and for each game apart, which opens its sheet. */
  private others(): Node[] {
    const square = (id: string, sign: string, { name, says }: { name: string; says: string }, press: () => void) =>
      this.button(`game ${id}`, press, h("i", { class: "sign" }, glyph(sign)), h("b", {}, name), h("small", {}, says));
    return [h("div", { class: "squares" },
      ...OTHER_GAMES.map(({ game, sign }) => square(game, sign, GAMES[game], () => this.show(game))),
      ...SIDES.filter((g) => g.ready).map((g) => square(g.id, g.sign, g, () => g.id === "horde" ? this.show("horde") : this.side(g))))];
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
  /** « Sept âges, une nuit »: the same page; an arena pressed there asks for its world only. */
  private horde(): Node[] {
    return [...this.shelf.toPlay(), h("details", {}, h("summary", {}, "Comment jouer"), howList(HORDE.how))];
  }
  /** The games won and the difficulties won there in « Les Mauvais Coups ». */
  private cityShown(id: string): Pick<ArenaSave, "wins" | "medals"> {
    const runs = Object.entries(this.progress.cityOf(id)) as [Track, CityRun][];
    return { wins: runs.reduce((n, [, r]) => n + r.wins, 0), medals: runs.filter(([, r]) => r.wins).map(([t]) => t) };
  }
  /** All of an arena: what one meets there, the level, then the night begins; where one builds, what else can be done with it. */
  night(save: ArenaSave): void {
    const world = this.arenaWorlds(save, () => this.night(save));
    if (this.game === "horde") {
      const play = this.button("main go", () => (this.close(), this.act.side("horde", save.third ? "3d" : save.level ?? topOf(save, this.progress) ?? "normal", this.inWorld(save))), glyph("play"), h("span", {}, `Jouer le monde ${this.arenaWorld}`));
      return this.sheet(save.name, world, play);
    }
    const there = this.inWorld(save);
    // (a surprise not grown yet: it may be grown ahead, in the world shown)
    if (!save.blocks.length && save.complete) this.act.prepare(there);
    const names: Record<Level, string> = { easy: "Facile", normal: "Normal", hard: "Difficile" };
    const city = this.game === "city", runs = city ? this.progress.cityOf(save.id) : null, shown = city ? this.cityShown(save.id) : save;
    const record = (l: Track) => runs ? runs[l]?.score : save.best[l], won = Object.values(runs ?? {}).reduce((n, r) => n + r.wins, 0), tried = Object.values(runs ?? {}).reduce((n, r) => n + r.plays, 0);
    const top: Track | null = save.third ? "3d" : save.level ?? topOf(save, this.progress), levels: readonly Track[] = save.third ? ["3d"] : save.level ? [save.level] : [...LEVEL_IDS, "3d"], next = levels.find((l): l is Level => l !== "3d" && lacksOf(save, l, this.progress).length > 0);
    this.sheet(save.name, h("div", { class: "about" }, h("span", {}, picture(sizeOfSave(save)), SIZE_NAMES[sizeOfSave(save)]), h("span", {}, picture(there.relief === "gentle" ? "flat" : there.relief), RELIEFS.find((r) => r.id === there.relief)?.name ?? "Plat")),
      h("ul", { class: "asks deck-asks" }, ...save.decks.map((d) => h("li", { style: { "--sign": GAME_SIGNS[DECKS[d].game].color } }, glyph(GAME_SIGNS[DECKS[d].game].glyph), h("span", {}, (city ? JOBS : BRINGS)[DECKS[d].game], h("small", {}, DECKS[d].name))))),
      save.complete ? world : null,
      save.complete ? h("div", { class: `levels${save.level ? " single" : " four"}` }, ...levels.map((level) => {
        const lacks = lacksOf(save, level, this.progress), shut = lacks.length > 0, b: HTMLButtonElement = this.button(shut ? "shut" : level === top ? "main" : "", () => shut ? (this.refuse(b), this.toast(level === "3d" ? `Gagne d’abord en 3D : ${[...new Set(lacks.map((l) => DECKS[l.deck].name))].join(", ")}` : "Gagne d’abord les étoiles qui manquent")) : city ? this.act.city(there, level === "3d" ? "normal" : level, level === "3d") : this.act.playArena(there, level), shut ? glyph("lock") : level === "3d" ? glyph("eye") : picture(level),
          h("span", {}, level === "3d" ? "3D" : names[level], h("small", {}, shut ? "Fermé" : record(level) ? `Record ${points(record(level)!)}` : `Points ×${String(WORTH[level === "3d" ? "normal" : level]).replace(".", ",")}`)));
        return b;
      })) : null,
      ...(next && save.complete ? this.lacking(lacksOf(save, next, this.progress), wayOf(save, next)) : []),
      save.complete ? h("p", { class: "runs" }, medalsRow(shown), h("span", {}, runsOf(city ? { wins: won, losses: tried - won } : save))) : null,
      ...(this.game === "mine" ? ownActs(save, this.menu, this.arenas, this.act) : (this.game === "arena" || city) && this.arenas.list().some((o) => o.id === save.id) ? [h("div", { class: "row" }, removeAct(save, this.menu, this.arenas))] : []));
  }

  /** The world picked for the arenas, the same from one visit to the next. */
  private get arenaWorld(): number {
    const n = Number(readLocal(ARENA_WORLD).n);
    return Number.isInteger(n) && n >= 1 && n <= ARENA_WORLDS ? n : 1;
  }
  /**
   * An arena in that world: its site. A surprise, and any arena of « Sept âges », also takes the world's own streets and
   * relief (a surprise under its own id for each world); a saved arena keeps them, and so its buildings.
   */
  private inWorld(save: ArenaSave): ArenaSave {
    const n = this.arenaWorld, site = siteOf(n).id, kept = this.arenas.list().some((a) => a.id === save.id);
    if (kept && this.game !== "horde") return { ...save, site };
    const { seed, relief } = worldOf(`arena ${save.id}`, n);
    return { ...save, site, seed, relief, ...(!kept && { id: `${save.id}~w${n}` }) };
  }
  /** The worlds of an arena, as those of a place: the chosen one and its site, arrows, and all of them in one line. */
  private arenaWorlds(save: ArenaSave, then: () => void): HTMLElement {
    const won = wonSites(this.game === "city" || this.game === "horde" ? this.game : "arena", save), world = this.arenaWorld, go = (n: number) => (writeLocal(ARENA_WORLD, { n }), then());
    const arrow = (look: string, label: string, n: number) => {
      const b = this.button(`sq ${look}`, () => go(n), glyph("arrow"));
      return b.setAttribute("aria-label", label), b.disabled = n < 1 || n > ARENA_WORLDS, b;
    };
    const grid = h("div", { class: "world-grid" }, ...Array.from({ length: ARENA_WORLDS }, (_, i) => {
      const n = i + 1, beaten = won.includes(siteOf(n).id), b = this.button(`${beaten ? "won" : ""}${n === world ? " on" : ""}`, () => go(n), String(n));
      return b.setAttribute("aria-label", `Monde ${n} : ${siteOf(n).name}${beaten ? ", gagné" : ""}`), b.setAttribute("aria-pressed", String(n === world)), b;
    }));
    this.centres(grid);
    return h("section", { class: "worlds" },
      h("div", { class: "world-at" }, arrow("", "Monde précédent", world - 1), h("div", {}, h("b", {}, `Monde ${world}`), h("small", { class: won.includes(siteOf(world).id) ? "won" : "" }, `${siteOf(world).name}${won.includes(siteOf(world).id) ? " · gagné" : ""}`)), arrow("after", "Monde suivant", world + 1)),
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

  /** What is still to be won to play an arena at a level: a press leads there. */
  private lacking(decks: { deck: DeckId; stars: number }[], way: Way): Node[] {
    return [
      h("p", { class: "missing" }, `Pour y jouer en ${saysOfWay({ ...way }).split(" · ")[0]}, gagne à ce niveau (${saysOfWay(way)}) :`),
      ...decks.map(({ deck, stars }) => {
        const b = this.button("to-win", () => this.shelf.shows(deck, way), glyph(GAME_SIGNS[DECKS[deck].game].glyph), h("span", {}, DECKS[deck].name), starRow((1 << stars) - 1));
        return b.style.setProperty("--sign", GAME_SIGNS[DECKS[deck].game].color), b;
      }),
    ];
  }

  // ---- the way one plays
  /** The choice as it holds in a game: the highest difficulty may still be shut there. */
  private of = (game: PlayedId): Choice => ({ ...this.pick, relief: "rough", size: "medium", level: this.pick.level === "hard" && !this.progress.hardAt(game) ? "normal" : this.pick.level, third: this.pick.third && offers3D(game) ? true : undefined });
  /** What opens a place on a track (a difficulty, or « 3D »). */
  private opening(p: Place, track: Track): string {
    const says = track === "3d" ? "3D" : saysOfWay({ level: track, relief: "rough", size: "medium" }).split(" · ")[0].toLowerCase();
    return `Gagne un monde de « ${placesOf(p.game)[p.rank - 1].name} » en ${says}`;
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
    const tier = (name: string, icon: Node, track: Track, shut: boolean, on: boolean, more: Partial<Choice>): HTMLElement => {
      const age = all.filter((p) => !progress.shut(p, track)).at(-1)!.rank + 1, { played, lost } = progress.triesOf(game, track);
      const b: HTMLElement = this.button(`tier${on ? " on" : ""}${shut ? " shut" : ""}`, () => shut ? (this.refuse(b), this.toast("Gagne d’abord un lieu en normal")) : this.set(more, () => {}), shut ? glyph("lock") : icon, h("span", {}, name), h("small", {}, `Âge ${age}`), h("small", {}, `${played} jouées`), h("small", {}, `${lost} ratées`));
      b.setAttribute("aria-pressed", String(on)), b.setAttribute("aria-label", `${name} : âge ${age}, ${played} jouées, ${lost} ratées${shut ? ", pas encore ouverte" : ""}`);
      return b;
    };
    const levels = AXES[0].all.map((o) => { const level = o.id as Level; return tier(o.name, picture(o.id), level, level === "hard" && !progress.hardAt(game), !now.third && now.level === level, { level, third: undefined }); });
    const threeD = offers3D(game) ? [tier("3D", glyph("eye"), "3d", false, !!now.third, { level: "normal", third: true })] : [];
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
        const bit = bitOf(a, i), has = !!(progress.badgesAt(place.id) & bit), on = now[axis.id] === o.id && !now.third, shut = o.id === "hard" && !progress.hardAt(game);
        const b = this.button(`tile tint${i + 1}${on ? " on" : ""}${has ? " has" : ""}${shut ? " shut" : ""}`, () => shut ? (this.refuse(b), this.toast("Gagne d’abord un lieu en normal")) : this.set({ [axis.id]: o.id, third: undefined }, then),
          shut ? glyph("lock") : picture(o.id), h("span", {}, o.name), h("em", {}, has ? glyph("check") : null));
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
    const { progress } = this, all = placesOf(game), track: Track = trackOf(this.of(game)), next = progress.next(game, track), locked = all.find((p) => progress.shut(p, track));
    const opens = locked ? this.opening(locked, track) : "Tous les lieux sont ouverts", each = EACH + (offers3D(game) ? 1 : 0);
    return [
      h("p", { class: "goal" }, progress.all ? "Tout est débloqué" : opens, h("b", {}, `${progress.badges(game)} badges sur ${placesOf(game).length * each}`)),
      h("div", { class: "cards" }, ...all.map((p) => {
        const shut = progress.shut(p, track), won = progress.wonWorlds(p.id), stars = progress.starsOn(p.id, this.of(game)), full = countOf(progress.badgesAt(p.id)) >= each, tier = progress.tierOn(p.id, this.of(game));
        const el = this.button(`card${shut ? " shut" : p === next ? " now" : ""}${full ? " full" : ""}`, () => shut ? (this.refuse(el), this.toast(this.opening(p, track))) : this.open(p),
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

  /** The challenges of the day. */
  private quests(): Node[] {
    const { day, progress } = this, list = progress.quests(day), row = progress.row(day);
    return [
      h("div", { class: "streak" }, glyph("flame"), h("b", {}, String(row)), h("span", {}, row > 1 ? "jours d’affilée" : row ? "jour joué" : "Joue aujourd’hui", h("small", {}, progress.kept.played ? "C’est bon pour aujourd’hui" : "Une partie suffit"))),
      h("h2", {}, "Défis du jour"),
      ...list.map((q) => {
        const done = q.had >= q.n;
        return h("div", { class: `quest${q.taken ? " taken" : done ? " done" : ""}` },
          h("div", {}, h("b", {}, q.says), h("div", { class: "meter" }, h("i", { style: { width: `${q.had / q.n * 100}%` } })), h("small", {}, `${q.had} / ${q.n}`)),
          q.taken ? glyph("check") : done ? this.button("main", () => {
            const got = progress.take(q);
            if (!got) return;
            this.act.tell("prize"), this.draw();
            this.toast(xpBar(got.from, got.to, this.act.tell, 0.2), `+${q.xp} XP`);
          }, h("span", {}, `+${q.xp}`)) : h("span", { class: "worth" }, `+${q.xp}`, h("small", {}, "XP")));
      }),
    ];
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
    const shut = this.button("sq", () => this.close(), glyph("close")), fresh = this.sheetEl.hidden;
    shut.setAttribute("aria-label", "Fermer");
    // (drawn again over itself, a sheet stays where it was)
    const was = this.sheetEl.firstElementChild, low = was?.getAttribute("aria-label") === title ? was.scrollTop : 0;
    this.sheetEl.replaceChildren(h("section", { class: `sheet${fresh ? " rises" : ""}`, attrs: { role: "dialog", "aria-label": title } }, h("div", { class: "head" }, h("h1", {}, title), shut), ...inside));
    this.sheetEl.hidden = false, this.sheetEl.firstElementChild!.scrollTop = low;
  }
  private close(): void {
    this.sheetEl.hidden = true, this.sure = false, this.sheetEl.replaceChildren();
  }
  toast(...inside: (Node | string)[]): void {
    const el = h("div", { class: "toast", attrs: { role: "status" } }, ...inside);
    this.el.append(el), setTimeout(() => el.remove(), 2600);
  }

  /** A place, before it is played: on the first of its worlds that is not won yet. */
  open(place: Place): void {
    this.world = this.progress.nextWorld(place.id, 0, trackOf(this.of(place.game))), this.allWorlds = false, this.place(place);
  }
  private place(place: Place): void {
    const { progress } = this, { game } = place, pick = this.of(game), track = trackOf(pick), stars = progress.starsOn(place.id, pick), shut = progress.shut(place, track);
    const list = this.listed(place);
    const play = this.button(`main go ${game}${shut ? " shut" : ""}`, () => shut ? (this.refuse(play), this.toast(this.opening(place, track))) : this.act.play(place, { ...pick, ...worldOf(place.id, this.world), world: this.world }),
      glyph(shut ? "lock" : "play"), h("span", {}, `Jouer le monde ${this.world}`, h("small", {}, shut ? "Fermé à cette difficulté" : `Points ×${String(WORTH[pick.level]).replace(".", ",")}`)));
    this.sheet(place.name,
      h("div", { class: "cover" }, image(place.id), h("span", {}, `Âge ${place.age}`), h("p", {}, place.says)),
      this.deckLine(place, pick),
      h("ul", { class: "asks" }, ...askedOf(game, place.rank).map((says, i) => h("li", { class: stars >> i & 1 ? "sure" : "" }, glyph("star"), h("span", {}, says)))),
      this.board(game, place, () => this.place(place)),
      this.worldsOf(place, list),
      this.marks(place),
      play);
  }
  /** The worlds listed on the sheet; the chosen one moves to the next listed one if it is not among them. */
  private listed(place: Place): number[] {
    const { progress } = this, dif = trackOf(this.of(place.game)), list = shownWorlds(progress.runsIn(place.id, dif), this.allWorlds);
    if (!progress.worldOpen(place.id, this.world, dif)) this.world = progress.frontier(place.id, dif);
    if (!list.includes(this.world)) this.world = list.find((n) => n > this.world) ?? list.at(-1) ?? 1;
    return list;
  }
  /** Its worlds on the current difficulty: how many were won, the one that is chosen with arrows to the open listed ones beside it, and the listed ones in one line, the chosen one in the middle; the locked ones show a lock. */
  private worldsOf(place: Place, list: number[]): HTMLElement {
    const { progress, world } = this, dif = trackOf(this.of(place.game)), id = place.id, won = progress.worldsWon(id, dif), tried = progress.worldsPlayed(id, dif);
    const go = (n: number) => { this.world = Math.max(1, n), this.set({}, () => this.place(place)); };
    const open = (n: number) => progress.worldOpen(id, n, dif), wonHere = progress.worldWon(id, world, dif), lostHere = !wonHere && progress.worldPlayed(id, world, dif), w = worldOf(id, world);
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
      const b: HTMLElement = this.button(`${ok ? state : "locked"}${n === world ? " on" : ""}`, () => ok ? go(n) : (this.refuse(b), this.toast(`Gagne d’abord le monde ${progress.frontier(id, dif)}`)), ok ? String(n) : glyph("lock"));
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
  private deckLine({ id }: Place, way: Way): HTMLElement {
    const { name, game } = DECKS[id], tier = this.progress.tierOn(id, way);
    return h("p", { class: `deck-line ${tier}`, style: { "--sign": GAME_SIGNS[game].color } }, glyph(GAME_SIGNS[game].glyph),
      h("span", {}, tier === "shut" ? `Une étoile ici : le deck « ${name} »` : `Deck ${TIER_NAMES[tier].toLowerCase()} « ${name} »`, h("small", {}, `En ${saysOfWay(way)}, et plus facile`)));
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
