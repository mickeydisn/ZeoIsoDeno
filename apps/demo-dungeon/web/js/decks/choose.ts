/// <reference lib="dom" />
/**
 * The arenas in the menus, on two pages: « La Grande Arène », to play one (a surprise, those of the day, one's own), and « Mes
 * belles arènes », to build: the decks one has, a new arena (how one wants to play it, then 3 or 4 decks, one a game), and those one built. Each deck and each arena is a picture, as the places of the other games are.
 */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, starRow } from "../ending.ts";
import { picture } from "../icons.ts";
import { type Arenas, MOST_ARENAS } from "../meta/arenas.ts";
import { AXES, EASIEST, LEVEL_IDS, saysOfWay, type Way } from "../meta/badges.ts";
import { GAMES, type Place, placeOf } from "../meta/places.ts";
import type { Progress, Track } from "../meta/progress.ts";
import { enough, FEW, surpriseOf } from "./daily.ts";
import { DECK_IDS, DECKS } from "./decks.ts";
import { deal } from "./fill.ts";
import { newArena } from "./hand.ts";
import { type ArenaActs, arenaCell, type Menu } from "./mine.ts";
import { GAME_SIGNS, TIER_NAMES } from "./signs.ts";
import { ACTIONS, type ActionId, type ArenaSave, type DeckId } from "./types.ts";

const MANY = 4;
const seedNow = () => 1 + Math.floor(Math.random() * 1e6);
/** What a deck of each game brings. */
export const BRINGS: Record<ActionId, string> = {
  dungeon: "Des monstres et un boss", mission: "Des gardes et des trésors", fire: "Des feux à éteindre, qui donnent un bouclier", haul: "Des commandes, qui donnent des armes", feast: "Des invités, qui donnent de la vie",
};

export interface ShelfActs extends ArenaActs {
  /** A surprise may be asked for soon: it is grown ahead. */
  prepare(save: ArenaSave): void;
  /** The sheet of a place, over the page one is on, to be played that way. */
  open(place: Place, way: Way, third?: true): void;
  /** To the arenas one builds. */
  toBuild(): void;
  /** True: a surprise may hold any deck, won or not (« Sept âges »). */
  free?(): boolean;
  /** What the game one is in kept of an arena, shown on its cell; none: what the arena itself says. */
  shown?(a: ArenaSave): Pick<ArenaSave, "wins" | "medals">;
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
  /** The decks picked for the surprise arena being composed; none: all at random. */
  private surprised: DeckId[] = [];
  /** Drawn when the sheet of the surprise opens. */
  private seed = 0;
  /** The game whose decks the surprise sheet shows. */
  private surpriseGame: ActionId = "dungeon";

  constructor(private menu: Menu, private progress: Progress, readonly arenas: Arenas, private acts: ShelfActs) {}

  private get own(): DeckId[] {
    return DECK_IDS.filter((id) => this.progress.tierOf(id) !== "shut");
  }
  /** Those one may build with, that way. */
  private ownOn = (way: Way): DeckId[] => this.acts.free?.() ? [...DECK_IDS] : DECK_IDS.filter((id) => this.progress.tierOn(id, way) !== "shut");
  /** Enough of them, of enough games. */
  private can = (way: Way): boolean => enough(this.ownOn(way));
  get title(): string {
    return TITLES[this.screen];
  }
  /** The level the arenas are thrown at: that one chose, else the hardest one has decks enough for. */
  private get level(): Track {
    const { level } = this.arenas, can = LEVEL_IDS.filter((l) => this.can({ ...EASIEST, level: l }));
    return !can.length || (level === "3d" ? enough(this.ownAt(level)) : can.includes(level)) ? level : can.at(-1)!;
  }
  /** Those a surprise may hold at a difficulty, or in 3D (won there). */
  private ownAt = (track: Track): DeckId[] => this.acts.free?.() ? [...DECK_IDS] : track === "3d" ? DECK_IDS.filter((id) => this.progress.all || this.progress.wonIn(id, "3d")) : this.ownOn({ ...EASIEST, level: track });
  /** What is unlocked has changed: nothing chosen before holds. */
  renew(): void {
    this.reset(), this.way = { ...EASIEST };
  }
  reset(): void {
    this.screen = "list", this.picked = [], this.surprised = [], this.surpriseGame = "dungeon", this.sight = { ...EASIEST };
  }
  /** The place of a deck, to be won that way. */
  shows(deck: DeckId, way: Way, third?: true): void {
    this.acts.open(placeOf(deck), way, third);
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
    const { menu, acts, progress } = this, mine = this.arenas.list().filter((a) => a.complete);
    return [
      this.wide("", "redo", "Arène surprise", "Choisis tes decks, ou tout au hasard", "play", () => (this.seed = seedNow(), this.compose())),
      h("h2", {}, "Mes arènes"),
      mine.length ? h("div", { class: "cards" }, ...mine.map((a) => arenaCell(a, menu, acts, progress, acts.shown?.(a)))) : h("p", { class: "note" }, "Tes arènes seront ici."),
      menu.button("to-build", acts.toBuild, glyph("hammer"), h("span", {}, mine.length ? "Mes belles arènes" : "Construis ta première arène")),
    ];
  }
  /** The surprise, composed in a sheet: four slots (three for the arena, one en plus), the games, the decks of the game shown. */
  private compose(): void {
    const { menu, level } = this, own = this.ownAt(level), picked = this.surprised = this.surprised.filter((d) => own.includes(d));
    const has = (g: ActionId) => own.some((d) => DECKS[d].game === g), shown = this.surpriseGame = has(this.surpriseGame) ? this.surpriseGame : ACTIONS.find(has) ?? this.surpriseGame;
    const surprise = surpriseOf(this.seed, own, level, picked);
    if (enough(own)) this.acts.prepare(surprise);
    const go = menu.button("main go", () => this.acts.play(surprise), glyph("play"), h("span", {}, "Lancer l’arène surprise"));
    go.disabled = !enough(own);
    menu.sheet("Arène surprise",
      h("div", { class: "board" }, this.hardness(level)),
      h("div", { class: "slots" }, ...Array.from({ length: MANY }, (_, i) => this.surpriseSlot(picked[i], i))),
      h("div", { class: "five" }, ...ACTIONS.map((g) => this.surpriseGameButton(g, own, picked))),
      h("div", { class: "cards" }, ...own.filter((d) => DECKS[d].game === shown).map((d) => this.surpriseCard(d, picked))),
      h("p", { class: "note" }, "Les cases vides sont tirées au hasard"),
      enough(own) ? null : h("p", { class: "missing" }, `Il te faut ${FEW} decks. Encore ${FEW - own.length} à gagner.`),
      go);
  }
  /** A slot of the surprise: its deck, with a ✕ to take that slot out (by its place); an empty one says what it gets. */
  private surpriseSlot(id: DeckId | undefined, i: number): HTMLElement {
    const extra = i >= FEW;
    if (!id) return h("div", { class: `slot${extra ? " extra" : ""}` }, h("b", {}, extra ? "+" : "?"), h("small", {}, extra ? "En plus" : "Au hasard"));
    const { name, game } = DECKS[id], b = this.menu.button("slot-in", () => this.surpriseDrop(i), h("img", { src: `img/${id}.png`, alt: "", draggable: false }), h("span", {}, name), h("i", {}, glyph(GAME_SIGNS[game].glyph)), h("em", {}, glyph("close")));
    b.style.setProperty("--sign", GAME_SIGNS[game].color), b.setAttribute("aria-label", `Retirer ${name}`);
    return b;
  }
  /** One game of the surprise: its sign, its name, how many slots hold its decks; none unlocked: a lock, and a word. */
  private surpriseGameButton(g: ActionId, own: readonly DeckId[], picked: readonly DeckId[]): HTMLElement {
    const shut = !own.some((d) => DECKS[d].game === g), n = picked.filter((d) => DECKS[d].game === g).length, { menu } = this;
    const b = menu.button(`${g === this.surpriseGame ? "on" : ""}${shut ? " shut" : ""}`, () => shut ? menu.toast(`${GAMES[g].name} : pas encore débloqué`) : (this.surpriseGame = g, this.compose()),
      glyph(shut ? "lock" : GAME_SIGNS[g].glyph), h("small", {}, GAMES[g].short), n ? h("b", { class: "count" }, String(n)) : null);
    b.style.setProperty("--sign", GAME_SIGNS[g].color), b.setAttribute("aria-pressed", String(g === this.surpriseGame));
    return b;
  }
  /** A deck of the game shown, to add to the next empty slot; a deck already in says how many times (×2), and a press adds one more. */
  private surpriseCard(id: DeckId, picked: readonly DeckId[]): HTMLElement {
    const { name, age } = DECKS[id], n = picked.filter((d) => d === id).length;
    const b = this.menu.button(`card deck${n ? " in" : ""}`, () => this.surprisePick(id),
      h("span", { class: "view" }, h("img", { src: `img/${id}.png`, alt: "", loading: "lazy", draggable: false }), h("em", {}, `Âge ${age}`), n ? h("i", { class: "tick" }, n > 1 ? `×${n}` : glyph("check")) : null),
      h("b", {}, name));
    return b.setAttribute("aria-pressed", String(n > 0)), b;
  }
  /** How hard the surprise is: only decks won there, or on a harder level, come in them. */
  private hardness(now: Track): HTMLElement {
    const [axis] = AXES, { menu } = this;
    const third = now === "3d", few = !enough(this.ownAt("3d")), eye = menu.button(`tile tint4${third ? " on" : ""}${few ? " shut" : " has"}`, () => few ? menu.toast(`Gagne d’abord ${FEW} decks en 3D`) : (this.arenas.level = "3d", this.compose()), glyph(few ? "lock" : "eye"), h("span", {}, "3D"));
    eye.setAttribute("aria-pressed", String(third));
    return h("div", { class: "line four", attrs: { role: "group", "aria-label": axis.name } }, h("small", {}, glyph(axis.glyph), axis.name), ...LEVEL_IDS.map((id, i) => {
      const on = id === now, shut = !this.can({ ...EASIEST, level: id }), { name } = axis.all[i];
      const b = menu.button(`tile${on ? " on" : ""}${shut ? " shut" : " has"}`, () => shut ? menu.toast(`Gagne d’abord ${FEW} decks en ${name.toLowerCase()}`) : (this.arenas.level = id, this.compose()), shut ? glyph("lock") : picture(id), h("span", {}, name));
      return b.setAttribute("aria-pressed", String(on)), b;
    }), eye);
  }
  /** A press adds the deck to the next empty slot, the same deck again if wanted; at MANY slots full, it says so. */
  private surprisePick(id: DeckId): void {
    const { surprised } = this;
    if (surprised.length >= MANY) return this.menu.toast(`${MANY} decks au plus`);
    this.surprised = [...surprised, id];
    this.compose();
  }
  /** A filled slot is emptied: only that one, by its place in the list (the same deck may be in twice). */
  private surpriseDrop(at: number): void {
    this.surprised = this.surprised.filter((_, i) => i !== at);
    this.compose();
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
      ...(mine.length ? [h("div", { class: "cards" }, ...mine.map((a) => arenaCell(a, menu, acts, progress)))] : [h("p", { class: "note" }, "Tes arènes seront ici.")]),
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
        const i = axis.all.findIndex((o) => o.id === sight[axis.id]), b = menu.button("chip", () => (this.sight = { ...sight, [axis.id]: axis.all[(i + 1) % axis.all.length].id }, menu.redraw()), picture(sight[axis.id]), h("span", {}, h("small", {}, axis.name), axis.all[i].name));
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
          const b = menu.button(`tile${on ? " on" : ""}${shut ? " shut" : " has"}`, () => shut ? menu.toast(`Gagne d’abord ${FEW} decks en ${saysOfWay(to)}`) : (this.way = to, menu.redraw()), shut ? glyph("lock") : picture(o.id), h("span", {}, o.name));
          return b.setAttribute("aria-pressed", String(on)), b;
        })))),
      can ? h("p", { class: "note" }, "Tes étoiles décident : un deck va jusqu’au niveau où tu l’as gagné. Qui gagne le plus dur a aussi le plus facile.") : h("p", { class: "missing" }, `Il te faut ${FEW} decks. Gagne une étoile de plus à ce niveau.`),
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
  /** A deck is in or out (no deck twice); several decks of one game may be in. Then the next game that has a deck. */
  private pick(id: DeckId): void {
    const { picked } = this, { game } = DECKS[id];
    if (picked.includes(id)) this.picked = picked.filter((o) => o !== id), this.game = game;
    else if (picked.length >= MANY) return this.menu.toast(`${MANY} decks au plus : retires-en un en haut`);
    else {
      this.picked = [...picked, id];
      const free = ACTIONS.filter((g) => !this.picked.some((d) => DECKS[d].game === g) && this.ownOn(this.way).some((d) => DECKS[d].game === g));
      if (this.picked.length < FEW && free.length) this.game = free.find((g) => ACTIONS.indexOf(g) > ACTIONS.indexOf(game)) ?? free[0];
    }
    this.menu.redraw();
  }
  private start(decks: DeckId[]): void {
    const { way } = this, seed = seedNow(), pieces = deal(decks, Object.fromEntries(decks.map((d) => [d, this.progress.tierOn(d, way)])), seed);
    this.reset(), this.acts.build(newArena(this.arenas.list(), decks, pieces, seed, Date.now(), way));
  }
}
