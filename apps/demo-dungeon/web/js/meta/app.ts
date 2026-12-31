/// <reference lib="dom" />
/**
 * The menus, as those of a game for a phone: three pages with their tabs at the bottom (play, challenges, trophies), the arenas to play and those to build, the
 * path of each game with the way it is played kept in sight over it (difficulty, ground, size, day or night), and sheets
 * that come from below for that way, a place, the player and the settings. The rules are in progress.ts, the badges in badges.ts.
 */
import { type Definition, DEFINITIONS, drawnRatio, isSeen } from "@iso-game/page/definition.ts";
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, points, starRow, xpBar } from "../ending.ts";
import { picture } from "../icons.ts";
import { artRatio } from "../pixels.ts";
import type { Event } from "../noise.ts";
import { type GameId, GAMES, type Place, PLAYED, type PlayedId, PLACES, placesOf, RELICS } from "./places.ts";
import { BRINGS, Shelf } from "../decks/choose.ts";
import { medalsRow, type Menu, ownActs, removeAct, runsOf, SIZE_NAMES, trophySign } from "../decks/mine.ts";
import { DECKS } from "../decks/decks.ts";
import { GAME_SIGNS, TIER_NAMES } from "../decks/signs.ts";
import type { Level } from "../beasts/hero.ts";
import { lacksOf, topOf, wayOf } from "../decks/rights.ts";
import { type ArenaSave, type DeckId, sizeOfSave } from "../decks/types.ts";
import type { Arenas } from "./arenas.ts";
import { AXES, bitAt, LEVEL_IDS, bitOf, MANY, RELIEFS, SIZES, saysOfWay, countOf, EACH, type Way } from "./badges.ts";
import { shownWorlds, worldOf } from "./worlds.ts";
import { dayOf, levelOf, OUTFITS, type Outfit, type Progress, titleOf, TROPHIES, WORTH } from "./progress.ts";
import { askedOf } from "./tally.ts";

/** How a place is played; kept from a visit to the next. */
export interface Choice extends Way {
  /** Of all but a dungeon. */
  time: "day" | "night";
  /** The world that is played: its number and seed (worlds.ts); its size and ground are those of the choice then. */
  world?: number;
  seed?: number;
  /** The bonus « 3e personne »: the camera behind the player; nothing of it is kept. */
  behind?: true;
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
  playArena(save: ArenaSave, level: Level): void;
  /** The choice, to be kept. */
  keep(pick: Choice): void;
}
export interface Settings { definition: Definition; sound: boolean; effects: boolean; fine: boolean }
type Page = "play" | "quests" | "prizes";
const PAGES: [Page, string, string][] = [["play", "play", "Jouer"], ["quests", "calendar", "Défis"], ["prizes", "cup", "Trophées"]];
const SAYS: Record<Definition["id"], string> = { mini: "Très gros pixels", extra: "Gros pixels, couleurs de pixel art", light: "Pour un téléphone lent", middle: "Bon compromis", fine: "La plus nette" };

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
  private game: GameId | null = null;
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
      build: act.build, play: (save) => this.night(save), toBuild: () => this.show("mine"),
      // a place that is shut only says what opens it
      open: (p, { level }) => {
        if (progress.shut(p, level)) return this.toast(this.opening(p, level));
        act.keep(this.pick = { ...this.pick, level }), this.open(p);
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
  show(game: GameId | null = this.game): void {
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
    if (this.game) return this.show(null), true;
    if (this.page !== "play") return this.page = "play", this.draw(), true;
    return false;
  }

  private draw(): void {
    const { progress, game } = this, all = game === "arena" || game === "mine", { level, had, of } = levelOf(progress.kept.xp);
    if (game) this.top.replaceChildren(
      this.button("sq", () => this.back(), glyph("arrow")),
      h("h1", {}, game === "mine" ? this.shelf.title : GAMES[game].name),
      game === "behind" ? "" : h("span", { class: "purse" }, glyph(all ? "cards" : "star"), all ? `${PLACES.filter((p) => progress.tierOf(p.id) !== "shut").length} / ${PLACES.length}` : `${progress.stars(game)} / ${placesOf(game).length * 3}`));
    else {
      const ring = h("b", { class: "level ring", style: { "--had": `${had / of * 360}deg` } }, h("span", {}, String(level)));
      this.top.replaceChildren(
        this.button("me", () => this.profile(), ring, h("span", {}, titleOf(level), h("small", {}, `${had} / ${of} XP`))),
        h("span", { class: "purse" }, glyph("star"), String(progress.stars())),
        this.button("sq", () => this.config(), glyph("gear")));
    }
    for (const b of this.top.querySelectorAll(".sq")) b.setAttribute("aria-label", game ? "Retour" : "Réglages");
    this.el.dataset.game = game ?? "";
    this.tabs.hidden = !!game, this.ways.hidden = !game || all || game === "behind";
    if (game && game !== "arena" && game !== "mine" && game !== "behind") this.ways.replaceChildren(...this.chips(game));
    const waits = progress.waiting(this.day);
    this.tabs.replaceChildren(...PAGES.map(([id, sign, name]) => {
      const b = this.button(id === this.page ? "on" : "", () => (this.page = id, this.draw(), this.body.scrollTop = 0), glyph(sign), h("span", {}, name), id === "quests" && waits ? h("em", {}, String(waits)) : null);
      b.setAttribute("aria-current", id === this.page ? "page" : "false");
      return b;
    }));
    this.body.replaceChildren(h("div", { class: "col" }, ...(game === "arena" ? this.shelf.toPlay() : game === "mine" ? this.shelf.nodes() : game === "behind" ? this.thirds() : game ? this.path(game) : this.page === "play" ? this.home() : this.page === "quests" ? this.quests() : this.prizes())));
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
      this.button("bonus", () => this.show("behind"), h("i", { class: "sign" }, glyph("eye")), h("span", {}, h("b", {}, GAMES.behind.name), h("small", {}, GAMES.behind.says)), h("em", {}, "Bonus")),
    ];
  }
  /** The bonus: the dungeons seen from behind the player, all open, another one each time. */
  private thirds(): Node[] {
    return [
      h("p", { class: "goal" }, "Un essai : choisis un donjon", h("b", {}, "Tout est ouvert, rien n’est compté")),
      h("div", { class: "cards" }, ...placesOf("dungeon").map((p) => this.button("card", () => this.act.play(p, { ...this.of("dungeon"), size: "small", behind: true }),
        h("span", { class: "view" }, image(p.id)), h("b", {}, p.name), h("small", {}, `Âge ${p.age}`)))),
    ];
  }
  /** All of an arena: what one meets there, the level, then the night begins; where one builds, what else can be done with it. */
  night(save: ArenaSave): void {
    const names: Record<Level, string> = { easy: "Facile", normal: "Normal", hard: "Difficile" };
    const top = save.level ?? topOf(save, this.progress), levels = save.level ? [save.level] : LEVEL_IDS, next = levels.find((l) => lacksOf(save, l, this.progress).length);
    this.sheet(save.name, h("div", { class: "about" }, h("span", {}, picture(sizeOfSave(save)), SIZE_NAMES[sizeOfSave(save)]), h("span", {}, picture(save.relief === "gentle" ? "flat" : save.relief), RELIEFS.find((r) => r.id === save.relief)?.name ?? "Plat")),
      h("ul", { class: "asks deck-asks" }, ...save.decks.map((d) => h("li", { style: { "--sign": GAME_SIGNS[DECKS[d].game].color } }, glyph(GAME_SIGNS[DECKS[d].game].glyph), h("span", {}, BRINGS[DECKS[d].game], h("small", {}, DECKS[d].name))))),
      save.complete ? h("div", { class: `levels${save.level ? " single" : ""}` }, ...levels.map((level) => {
        const shut = lacksOf(save, level, this.progress).length > 0, b = this.button(shut ? "shut" : level === top ? "main" : "", () => shut ? (this.refuse(b), this.toast("Gagne d’abord les étoiles qui manquent")) : this.act.playArena(save, level), shut ? glyph("lock") : picture(level),
          h("span", {}, names[level], h("small", {}, shut ? "Fermé" : save.best[level] ? `Record ${points(save.best[level]!)}` : `Points ×${String(WORTH[level]).replace(".", ",")}`)));
        return b;
      })) : null,
      ...(next && save.complete ? this.lacking(lacksOf(save, next, this.progress), wayOf(save, next)) : []),
      save.complete ? h("p", { class: "runs" }, medalsRow(save), h("span", {}, runsOf(save))) : null,
      ...(this.game === "mine" ? ownActs(save, this.menu, this.arenas, this.act) : this.game === "arena" && this.arenas.list().some((o) => o.id === save.id) ? [h("div", { class: "row" }, removeAct(save, this.menu, this.arenas))] : []));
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
  private of = (game: PlayedId): Choice => ({ ...this.pick, relief: "rough", size: "medium", level: this.pick.level === "hard" && !this.progress.hardAt(game) ? "normal" : this.pick.level });
  /** What opens a place at a difficulty. */
  private opening(p: Place, level: Level): string {
    return `Gagne un monde de « ${placesOf(p.game)[p.rank - 1].name} » en ${saysOfWay({ level, relief: "rough", size: "medium" }).split(" · ")[0].toLowerCase()}`;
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
  /** What is chosen, always in sight over the places. */
  private chips(game: PlayedId): Node[] {
    const now = this.of(game), chip = (says: string, id: string, name: string, press: () => void) => {
      const b = this.button("chip", press, picture(id), h("span", {}, h("small", {}, says), name));
      b.setAttribute("aria-label", `${says} : ${name}. Changer`);
      return b;
    };
    return [
      ...AXES.slice(0, 1).map((a) => { const o = a.all.find((o) => o.id === now[a.id])!; return chip(a.name, o.id, o.name, () => this.choose(game)); }),
      ...(this.timed(game) ? [chip("Moment", now.time, TIMES.find((t) => t.id === now.time)!.name, () => this.set({ time: now.time === "day" ? "night" : "day" }, () => {}))] : []),
    ];
  }
  /** The difficulty, one press each. Of a place: which badges it has; of a game: how many of its places have each. */
  private board(game: PlayedId, place: Place | null, then: () => void): HTMLElement {
    const now = this.of(game), all = placesOf(game), { progress } = this;
    return h("div", { class: "board" }, ...AXES.slice(0, 1).map((axis, a) => h("div", { class: "line", attrs: { role: "group", "aria-label": axis.name } }, h("small", {}, glyph(axis.glyph), axis.name),
      ...axis.all.map((o, i) => {
        const bit = bitOf(a, i), n = place ? 0 : all.filter((p) => progress.badgesAt(p.id) & bit).length, has = place ? !!(progress.badgesAt(place.id) & bit) : n === all.length, on = now[axis.id] === o.id, shut = o.id === "hard" && !progress.hardAt(game);
        const b = this.button(`tile tint${i + 1}${on ? " on" : ""}${has ? " has" : ""}${shut ? " shut" : ""}`, () => shut ? (this.refuse(b), this.toast("Gagne d’abord un lieu en normal")) : this.set({ [axis.id]: o.id }, then),
          shut ? glyph("lock") : picture(o.id), h("span", {}, o.name), place ? h("em", {}, has ? glyph("check") : null) : h("em", { class: "much" }, `${n}/${all.length}`));
        b.setAttribute("aria-pressed", String(on)), b.setAttribute("aria-label", `${axis.name} : ${o.name}, ${place ? has ? "badge gagné" : "badge à gagner" : `${n} badges sur ${all.length}`}`);
        return b;
      }))));
  }
  private choose(game: PlayedId): void {
    this.sheet("La difficulté",
      h("p", {}, "Un lieu s’ouvre quand tu as gagné un monde du lieu d’avant, à cette difficulté."),
      this.board(game, null, () => this.choose(game)),
      this.button("main", () => this.close(), glyph("check"), h("span", {}, "C’est bon")));
  }
  /** On a card: the badges, axis by axis, then those of the worlds won; the difficulty one plays is ringed. */
  private marks(p: Place): HTMLElement {
    const bits = this.progress.badgesAt(p.id), now = this.of(p.game);
    return h("span", { class: "marks", attrs: { role: "img", "aria-label": `${countOf(bits)} badges sur ${EACH}` } }, ...AXES.map((axis, a) =>
      h("span", {}, glyph(axis.glyph), ...axis.all.map((o, i) => h("i", { class: `tint${i + 1}${bits & bitAt(a, o.id) ? " has" : ""}${a === 0 && now[axis.id] === o.id ? " on" : ""}` })))),
      h("span", {}, glyph("cup"), ...MANY.map((_, i) => h("i", { class: `tint${i + 1}${bits & bitOf(3, i) ? " has" : ""}` }))));
  }

  /** The path of a game: its places, those that are shut with what opens them. */
  private path(game: PlayedId): Node[] {
    const { progress } = this, all = placesOf(game), { level } = this.of(game), next = progress.next(game, level), locked = all.find((p) => progress.shut(p, level));
    const opens = locked ? this.opening(locked, level) : "Tous les lieux sont ouverts";
    return [
      h("p", { class: "goal" }, progress.all ? "Tout est débloqué" : opens, h("b", {}, `${progress.badges(game)} badges sur ${placesOf(game).length * EACH}`)),
      h("div", { class: "cards" }, ...all.map((p) => {
        const shut = progress.shut(p, level), won = progress.wonWorlds(p.id), stars = progress.starsOn(p.id, this.of(game)), full = countOf(progress.badgesAt(p.id)) === EACH, tier = progress.tierOn(p.id, this.of(game));
        const el = this.button(`card${shut ? " shut" : p === next ? " now" : ""}${full ? " full" : ""}`, () => shut ? (this.refuse(el), this.toast(this.opening(p, level))) : this.open(p),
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
    this.world = this.progress.nextWorld(place.id), this.allWorlds = false, this.place(place);
  }
  private place(place: Place): void {
    const { progress } = this, { game } = place, pick = this.of(game), stars = progress.starsOn(place.id, pick), shut = progress.shut(place, pick.level);
    const list = this.listed(place);
    const play = this.button(`main go ${game}${shut ? " shut" : ""}`, () => shut ? (this.refuse(play), this.toast(this.opening(place, pick.level))) : this.act.play(place, { ...pick, ...worldOf(place.id, this.world), world: this.world }),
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
    const list = shownWorlds(this.progress.worlds(place.id), this.allWorlds);
    if (!list.includes(this.world)) this.world = list.find((n) => n > this.world) ?? list.at(-1) ?? 1;
    return list;
  }
  /** Its worlds: how many were won, the one that is chosen with arrows to the listed ones beside it, and the listed ones in one line, the chosen one in the middle. */
  private worldsOf(place: Place, list: number[]): HTMLElement {
    const { progress, world } = this, all = progress.worlds(place.id), tried = Object.keys(all).map(Number), won = progress.wonWorlds(place.id);
    const go = (n: number) => { this.world = Math.max(1, n), this.set({}, () => this.place(place)); };
    const run = all[world], w = worldOf(place.id, world), says = !run ? "Pas encore joué" : run.won ? `Gagné ${run.won} fois${run.lost ? `, raté ${run.lost}` : ""}` : `Raté ${run.lost} fois`;
    const arrow = (look: string, label: string, n: number | undefined) => {
      const b = this.button(`sq ${look}`, () => n !== undefined && go(n), glyph("arrow"));
      return b.setAttribute("aria-label", label), b.disabled = n === undefined, b;
    };
    const toggle = this.button("world-title", () => (this.allWorlds = !this.allWorlds, this.set({}, () => this.place(place))),
      h("b", {}, `Monde ${world}`), h("small", {}, this.allWorlds ? "Voir seulement ceux à gagner" : "Voir tous les mondes"));
    toggle.setAttribute("aria-pressed", String(this.allWorlds));
    const cell = (n: number): HTMLElement => {
      const r = all[n], b = this.button(`${!r ? "" : r.won ? "won" : "lost"}${n === world ? " on" : ""}`, () => go(n), String(n));
      b.dataset.n = String(n);
      return b.setAttribute("aria-label", `Monde ${n} : ${!r ? "pas encore joué" : r.won ? "gagné" : "raté"}`), b.setAttribute("aria-pressed", String(n === world)), b;
    };
    const track = h("div", { class: "world-grid" }, ...list.map(cell));
    // (the chosen one is centred once it is in the page; the sheet does not move up or down)
    const centre = () => {
      const on = track.querySelector<HTMLElement>(".on");
      if (!on) return;
      const c = on.getBoundingClientRect(), t = track.getBoundingClientRect();
      track.scrollLeft += c.left + c.width / 2 - (t.left + t.width / 2);
    };
    requestAnimationFrame(centre);
    // (what settles near the middle is chosen; a programmatic centring picks the same world, so it stops there)
    let settle = 0;
    track.addEventListener("scroll", () => {
      clearTimeout(settle);
      settle = setTimeout(() => {
        if (!track.isConnected) return;
        const t = track.getBoundingClientRect(), mid = t.left + t.width / 2;
        let near: HTMLElement | undefined, gap = Infinity;
        for (const b of track.querySelectorAll<HTMLElement>("button")) {
          const r = b.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid);
          if (d < gap) gap = d, near = b;
        }
        const n = Number(near?.dataset.n);
        if (n && n !== this.world) go(n);
      }, 140);
    });
    track.addEventListener("wheel", (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault(), track.scrollLeft += e.deltaY;
    }, { passive: false });
    const before = list.filter((n) => n < world).at(-1), after = list.find((n) => n > world);
    return h("section", { class: "worlds" },
      h("h2", {}, won ? `${won} monde${won > 1 ? "s" : ""} gagné${won > 1 ? "s" : ""} sur ${tried.length} joué${tried.length > 1 ? "s" : ""}` : "Aucun monde gagné"),
      h("div", { class: "world-at" }, arrow("", "Monde précédent", before),
        h("div", {}, toggle, h("small", {}, `${SIZES.find((o) => o.id === w.size)!.name} · ${RELIEFS.find((o) => o.id === w.relief)!.name}`), h("small", { class: !run ? "" : run.won ? "won" : "lost" }, says)),
        arrow("after", "Monde suivant", after)),
      track);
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
