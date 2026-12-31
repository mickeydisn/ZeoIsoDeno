/// <reference lib="dom" />
/**
 * The arenas in the menus, on two pages: « La Grande Arène », to play one (a surprise, those of the day, one's own), and « Mes
 * belles arènes », to build: the decks one has, a new arena (how one wants to play it, then 3 or 4 decks, one a game), and those one built. Each deck and each arena is a picture, as the places of the other games are.
 */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, starRow } from "../ending.ts";
import { picture } from "../icons.ts";
import { type Arenas, MOST_ARENAS } from "../meta/arenas.ts";
import type { Level } from "../beasts/hero.ts";
import { AXES, EASIEST, LEVEL_IDS, saysOfWay, type Way } from "../meta/badges.ts";
import { GAMES, type Place, placeOf, placesOf } from "../meta/places.ts";
import { dayOf, type Progress } from "../meta/progress.ts";
import { enough, FEW, gamesOf, surpriseOf } from "./daily.ts";
import { DECK_IDS, DECKS } from "./decks.ts";
import { deal } from "./fill.ts";
import { newArena } from "./hand.ts";
import { type ArenaActs, arenaCard, type Menu } from "./mine.ts";
import { GAME_SIGNS, TIER_NAMES } from "./signs.ts";
import { ACTIONS, type ActionId, type ArenaSave, type DeckId } from "./types.ts";

const MANY = 4;
const seedNow = () => 1 + Math.floor(Math.random() * 1e6);
/** What a deck of each game brings. */
export const BRINGS: Record<ActionId, string> = {
  dungeon: "Des monstres et un boss", mission: "Des gardes et des trésors", fire: "Des feux à éteindre, qui donnent un bouclier", haul: "Des commandes, qui donnent des armes", feast: "Des invités, qui donnent de la vie",
};

export interface ShelfActs extends ArenaActs {
  /** The sheet of a place, over the page one is on, to be played that way. */
  open(place: Place, way: Way): void;
  /** To the arenas one builds. */
  toBuild(): void;
}
/** The screens of « Mes belles arènes »: the list, the decks one has; how one wants to play a new arena, then its decks. */
type Screen = "list" | "stock" | "way" | "pick";
const TITLES: Record<Screen, string> = { list: "Mes belles arènes", stock: "Mes decks", way: "Nouvelle arène", pick: "Choisis tes decks" };

export class Shelf {
  private screen: Screen = "list";
  private picked: DeckId[] = [];
  private game: ActionId = "dungeon";
  /** The way the decks are looked at, and that of the new arena. */
  private sight: Way = { ...EASIEST };
  private way: Way = { ...EASIEST };

  constructor(private menu: Menu, private progress: Progress, readonly arenas: Arenas, private acts: ShelfActs) {}

  private get own(): DeckId[] {
    return DECK_IDS.filter((id) => this.progress.tierOf(id) !== "shut");
  }
  /** Those one may build with, that way. */
  private ownOn = (way: Way): DeckId[] => DECK_IDS.filter((id) => this.progress.tierOn(id, way) !== "shut");
  /** Enough of them, of enough games. */
  private can = (way: Way): boolean => enough(this.ownOn(way));
  get title(): string {
    return TITLES[this.screen];
  }
  /** The level the arenas are thrown at: that one chose, else the hardest one has decks enough for. */
  private get level(): Level {
    const { level } = this.arenas, can = LEVEL_IDS.filter((l) => this.can({ ...EASIEST, level: l }));
    return !can.length || can.includes(level) ? level : can.at(-1)!;
  }
  /** Those of today, at that level. */
  today(): ArenaSave[] {
    const { level } = this;
    return this.arenas.today(dayOf(new Date()), this.ownOn({ ...EASIEST, level }), level, this.progress.all);
  }
  /** What is unlocked has changed: nothing chosen before holds, the arenas of the day are thrown again. */
  renew(): void {
    this.reset(), this.way = { ...EASIEST }, this.today();
  }
  reset(): void {
    this.screen = "list", this.picked = [], this.sight = { ...EASIEST };
  }
  /** The place of a deck, to be won that way. */
  shows(deck: DeckId, way: Way): void {
    this.acts.open(placeOf(deck), way);
  }
  private to(screen: Screen): void {
    this.screen = screen, this.menu.redraw(true);
  }
  /** One step back; false: it is at its first screen. */
  back(): boolean {
    if (this.screen === "list") return false;
    return this.to(this.screen === "pick" ? "way" : "list"), true;
  }
  /** « La Grande Arène »: one is chosen to be played, nothing is built there. */
  toPlay(): Node[] {
    const { menu, acts, progress, level } = this, mine = this.arenas.list().filter((a) => a.complete), own = this.ownOn({ ...EASIEST, level });
    return [
      ...(enough(own) ? [
        h("div", { class: "board" }, this.hardness(level)),
        this.wide("", "redo", "Arène surprise", "Une nouvelle carte à chaque fois", "play", () => acts.play(surpriseOf(seedNow(), own, level))),
        h("h2", {}, "Les arènes du jour"),
        h("div", { class: "arena-cards" }, ...this.today().map((a) => arenaCard(a, menu, acts, progress))),
      ] : this.poor(own)),
      h("h2", {}, "Mes arènes"),
      ...(mine.length ? [h("div", { class: "arena-cards" }, ...mine.map((a) => arenaCard(a, menu, acts, progress)))] : []),
      menu.button("to-build", acts.toBuild, glyph("hammer"), h("span", {}, mine.length ? "Mes belles arènes" : "Construis ta première arène")),
    ];
  }
  /** How hard the surprise and the arenas of the day are: only decks won there, or on a harder level, come in them. */
  private hardness(now: Level): HTMLElement {
    const [axis] = AXES, { menu } = this;
    return h("div", { class: "line", attrs: { role: "group", "aria-label": axis.name } }, h("small", {}, glyph(axis.glyph), axis.name), ...LEVEL_IDS.map((id, i) => {
      const on = id === now, shut = !this.can({ ...EASIEST, level: id }), { name } = axis.all[i];
      const b = menu.button(`tile${on ? " on" : ""}${shut ? " shut" : " has"}`, () => shut ? menu.toast(`Gagne d’abord des decks de ${FEW} jeux en ${name.toLowerCase()}`) : (this.arenas.level = id, menu.redraw()), shut ? glyph("lock") : picture(id), h("span", {}, name));
      return b.setAttribute("aria-pressed", String(on)), b;
    }));
  }
  /** Not enough decks to throw an arena: the games to win one in. */
  private poor(own: readonly DeckId[]): Node[] {
    const had = gamesOf(own), left = FEW - had.length;
    return [
      h("p", { class: "missing" }, `Il te faut des decks de ${FEW} jeux. Encore ${left} : gagne une étoile dans ${left > 1 ? `${left} de ces jeux` : "un de ces jeux"}.`),
      ...ACTIONS.filter((g) => !had.includes(g)).map((g) => {
        const b = this.menu.button("to-win", () => this.acts.open(placesOf(g)[0], { ...EASIEST }), glyph(GAME_SIGNS[g].glyph), h("span", {}, GAMES[g].name), glyph("arrow"));
        return b.style.setProperty("--sign", GAME_SIGNS[g].color), b;
      }),
    ];
  }
  nodes(): Node[] {
    return this.screen === "stock" ? this.stock() : this.screen === "way" ? this.where() : this.screen === "pick" ? this.decks(this.picked) : this.list();
  }
  /** « Mes belles arènes »: the decks, a new one, and all those one has. */
  private list(): Node[] {
    const { menu, acts, progress } = this, mine = this.arenas.list();
    return [
      this.wide(" stock-to", "cards", "Mes decks", `${this.own.length} gagnés sur ${DECK_IDS.length}`, "arrow", () => this.to("stock")),
      this.wide(" new", "hammer", "Nouvelle arène", "Avec 3 ou 4 de tes decks", "arrow", () => mine.length >= MOST_ARENAS ? menu.toast(`${MOST_ARENAS} arènes : supprimes-en une`) : (this.picked = [], this.game = "dungeon", this.to("way"))),
      h("h2", {}, "Mes arènes"),
      ...(mine.length ? [h("div", { class: "arena-cards" }, ...mine.map((a) => arenaCard(a, menu, acts, progress)))] : [h("p", { class: "note" }, "Tes arènes seront ici.")]),
    ];
  }
  private wide = (look: string, sign: string, name: string, says: string, end: string, press: () => void): HTMLElement =>
    this.menu.button(`surprise${look}`, press, h("i", { class: "sign" }, glyph(sign)), h("span", {}, h("b", {}, name), h("small", {}, says)), glyph(end));

  // ---- all the decks
  /** Game by game, with the stars that count on the way one looks at; a press shows how to win more. */
  private stock(): Node[] {
    const { menu, progress, sight } = this, own = this.ownOn(sight);
    return [
      h("div", { class: "ways sight" }, ...AXES.map((axis) => {
        const i = axis.all.findIndex((o) => o.id === sight[axis.id]), b = menu.button("chip", () => (this.sight = { ...sight, [axis.id]: axis.all[(i + 1) % 3].id }, menu.redraw()), picture(sight[axis.id]), h("span", {}, h("small", {}, axis.name), axis.all[i].name));
        return b.setAttribute("aria-label", `${axis.name} : ${axis.all[i].name}. Changer`), b;
      })),
      h("p", { class: "note" }, `${own.length} deck${own.length > 1 ? "s" : ""} à ce niveau. Touche en haut pour changer.`),
      ...ACTIONS.flatMap((g) => {
        const all = DECK_IDS.filter((d) => DECKS[d].game === g);
        return [
          h("h3", { class: "of-game", style: { "--sign": GAME_SIGNS[g].color } }, glyph(GAME_SIGNS[g].glyph), GAMES[g].name, h("small", {}, `${all.filter((d) => own.includes(d)).length}/${all.length}`)),
          h("div", { class: "stock" }, ...all.map((d) => {
            const tier = progress.tierOn(d, sight), shut = tier === "shut";
            return menu.button(`card ${tier}`, () => this.acts.open(placeOf(d)!, sight),
              h("span", { class: "view" }, h("img", { src: `img/${d}.png`, alt: "", loading: "lazy", draggable: false }), shut ? h("span", { class: "bolt" }, glyph("lock")) : null),
              h("b", {}, DECKS[d].name), starRow(progress.all ? 7 : progress.starsOn(d, sight)));
          })),
        ];
      }),
    ];
  }

  // ---- a new arena: how one wants to play it
  private where(): Node[] {
    const { menu, way } = this, n = this.ownOn(way).length, can = this.can(way), next = menu.button("main go", () => (this.picked = this.picked.filter((d) => this.ownOn(way).includes(d)), this.to("pick")), glyph("cards"), h("span", {}, "Choisir les decks", h("small", {}, `${n} de tes decks y vont`)));
    next.disabled = !can;
    return [
      h("p", { class: "goal" }, "Comment veux-tu y jouer ?"),
      h("div", { class: "board" }, ...AXES.map((axis) => h("div", { class: "line", attrs: { role: "group", "aria-label": axis.name } }, h("small", {}, glyph(axis.glyph), axis.name),
        ...axis.all.map((o) => {
          const to = { ...way, [axis.id]: o.id } as Way, on = way[axis.id] === o.id, shut = !on && !this.can(to);
          const b = menu.button(`tile${on ? " on" : ""}${shut ? " shut" : " has"}`, () => shut ? menu.toast(`Gagne d’abord des decks de ${FEW} jeux en ${saysOfWay(to)}`) : (this.way = to, menu.redraw()), shut ? glyph("lock") : picture(o.id), h("span", {}, o.name));
          return b.setAttribute("aria-pressed", String(on)), b;
        })))),
      can ? h("p", { class: "note" }, "Tes étoiles décident : un deck va jusqu’au niveau où tu l’as gagné. Qui gagne le plus dur a aussi le plus facile.") : h("p", { class: "missing" }, `Il te faut des decks de ${FEW} jeux. Gagne une étoile dans un autre jeu.`),
      h("div", { class: "sticky" }, next),
    ];
  }

  // ---- the decks
  private decks(picked: DeckId[]): Node[] {
    const { menu, way } = this;
    const next = menu.button("main go", () => this.start(picked), glyph("hammer"), h("span", {}, "Construire", h("small", {}, picked.length < FEW ? `Encore ${FEW - picked.length} deck${FEW - picked.length > 1 ? "s" : ""}` : picked.length < MANY ? "Ou ajoute un 4e deck" : "4 decks : c’est plein")));
    next.disabled = picked.length < FEW;
    return [
      h("div", { class: "slots" }, ...Array.from({ length: MANY }, (_, i) => this.slot(picked[i], i))),
      h("p", { class: "goal" }, saysOfWay(way)),
      h("div", { class: "five" }, ...ACTIONS.map((g) => {
        const b = menu.button(`${g === this.game ? "on" : ""}${picked.some((d) => DECKS[d].game === g) ? " has" : ""}`, () => (this.game = g, menu.redraw()), glyph(GAME_SIGNS[g].glyph), h("small", {}, GAMES[g].short));
        b.style.setProperty("--sign", GAME_SIGNS[g].color), b.setAttribute("aria-pressed", String(g === this.game));
        return b;
      })),
      h("p", { class: "brings", style: { "--sign": GAME_SIGNS[this.game].color } }, glyph(GAME_SIGNS[this.game].glyph), h("b", {}, BRINGS[this.game])),
      h("div", { class: "cards" }, ...DECK_IDS.filter((d) => DECKS[d].game === this.game).map((d) => this.card(d, picked))),
      h("div", { class: "sticky" }, next),
    ];
  }
  private slot(id: DeckId | undefined, i: number): HTMLElement {
    if (!id) return h("div", { class: `slot${i >= FEW ? " extra" : ""}` }, h("b", {}, "+"), h("small", {}, i >= FEW ? "en plus" : `Deck ${i + 1}`));
    const { name, game } = DECKS[id], b = this.menu.button("slot full", () => this.pick(id), h("img", { src: `img/${id}.png`, alt: "", draggable: false }), h("i", {}, glyph(GAME_SIGNS[game].glyph)));
    b.style.setProperty("--sign", GAME_SIGNS[game].color), b.setAttribute("aria-label", `Retirer ${name}`);
    return b;
  }
  private card(id: DeckId, picked: DeckId[]): HTMLElement {
    const { name, age, twist } = DECKS[id], tier = this.progress.tierOn(id, this.way), shut = tier === "shut", on = picked.includes(id);
    const el = this.menu.button(`card deck${on ? " picked" : ""}${shut ? " shut" : ""}`, () => shut ? this.acts.open(placeOf(id)!, this.way) : this.pick(id),
      h("span", { class: "view" }, h("img", { src: `img/${id}.png`, alt: "", loading: "lazy", draggable: false }), h("em", {}, `Âge ${age}`), shut ? h("span", { class: "bolt" }, glyph("lock")) : on ? h("i", { class: "tick" }, glyph("check")) : null),
      h("b", {}, name), h("small", { class: shut ? "" : `deck-tier ${tier}` }, shut ? "Gagne 1 étoile à ce niveau" : `Deck ${TIER_NAMES[tier].toLowerCase()}`), shut ? null : h("small", {}, twist));
    return el.setAttribute("aria-pressed", String(on)), el;
  }
  /** One a game: another of the same game takes its place. Then the next game that has a deck. */
  private pick(id: DeckId): void {
    const { picked } = this, { game } = DECKS[id];
    if (picked.includes(id)) this.picked = picked.filter((o) => o !== id), this.game = game;
    else {
      const at = picked.findIndex((o) => DECKS[o].game === game);
      if (at >= 0) this.picked = picked.with(at, id);
      else if (picked.length >= MANY) return this.menu.toast(`${MANY} decks au plus : retires-en un en haut`);
      else {
        this.picked = [...picked, id];
        const free = ACTIONS.filter((g) => !this.picked.some((d) => DECKS[d].game === g) && this.ownOn(this.way).some((d) => DECKS[d].game === g));
        if (this.picked.length < FEW && free.length) this.game = free.find((g) => ACTIONS.indexOf(g) > ACTIONS.indexOf(game)) ?? free[0];
      }
    }
    this.menu.redraw();
  }
  private start(decks: DeckId[]): void {
    const { way } = this, seed = seedNow(), pieces = deal(decks, Object.fromEntries(decks.map((d) => [d, this.progress.tierOn(d, way)])), seed);
    this.reset(), this.acts.build(newArena(this.arenas.list(), decks, pieces, seed, Date.now(), way));
  }
}
