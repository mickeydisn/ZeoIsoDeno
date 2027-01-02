/// <reference lib="dom" />
/**
 * The arenas in the menus: the page of a game played in them (a surprise, or one's own), and « Mes belles arènes », the
 * centre: the decks one has, the documentation, a new arena (how one wants to play it, then 3 or 4 decks, one a game), a
 * surprise, and all the arenas. Each deck and each arena is a picture, as the places of the other games are.
 */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, starRow } from "../ending.ts";
import { picture } from "../icons.ts";
import { type Arenas, MOST_ARENAS } from "../meta/arenas.ts";
import { AXES, EASIEST, LEVEL_IDS, saysOfWay, type Way } from "../meta/badges.ts";
import { GAMES, type Place, placeOf } from "../meta/places.ts";
import type { Progress, Track } from "../meta/progress.ts";
import { enough, FEW, surpriseOf } from "./daily.ts";
import { BASED, fits, LACKS, type LinkedGame, SLOT, surpriseFor } from "./base.ts";
import { DECK_IDS, DECKS } from "./decks.ts";
import { deal } from "./fill.ts";
import { newArena } from "./hand.ts";
import { type ArenaActs, arenaCell, type Menu } from "./mine.ts";
import { FACES } from "../meta/faces.ts";
import { allWon } from "../meta/won.ts";
import { type Carried, carriedOf } from "../items/items.ts";
import { opensOf } from "../items/links.ts";
import { itemCard } from "../items/view.ts";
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
  /** The sheet of a place, over the page one is on. */
  open(place: Place): void;
  /** To the arenas one builds. */
  toBuild(): void;
  /** True: a surprise may hold any deck, won or not (« Jusqu’à l’aube »). */
  free?(): boolean;
  /** The linked game whose page one is on: its arenas need a deck of their own (base.ts). */
  linked?(): LinkedGame | undefined;
  /** True: a game always in 3D, no « 3D » level apart (« Les Mauvais Coups »). */
  solid?(): boolean;
  /** To the « Documentation », at a deck or not. */
  docs(deck?: DeckId): void;
  /** A line under its name; none: nothing. */
  note?(a: ArenaSave): string | undefined;
}
/** The screens of « Mes belles arènes »: the list, the decks one has; how one wants to play a new arena, then its decks. */
type Screen = "list" | "stock" | "way" | "pick";
const TITLES: Record<Screen, string> = { list: "Mes belles arènes", stock: "Mes decks", way: "Nouvelle arène", pick: "Choisis tes decks" };

export class Shelf {
  private screen: Screen = "list";
  private picked: DeckId[] = [];
  private game: ActionId = "dungeon";
  /** The way of the new arena. */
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
  /** Those one may build with: all one has, once and for all. */
  private ownAll = (): DeckId[] => this.acts.free?.() ? [...DECK_IDS] : this.own;
  get title(): string {
    return TITLES[this.screen];
  }
  /** The level the arenas are thrown at: the one chosen, any of them. */
  private get level(): Track {
    return this.arenas.level === "3d" && this.acts.solid?.() ? "normal" : this.arenas.level;
  }
  /** What is unlocked has changed: nothing chosen before holds. */
  renew(): void {
    this.reset(), this.way = { ...EASIEST };
  }
  reset(): void {
    this.away = false, this.screen = "list", this.picked = [], this.surprised = [], this.surpriseGame = "dungeon";
  }
  /** Came to pick the decks from elsewhere (the « Documentation »): the way back leaves the arenas. */
  private away = false;
  /** A new arena with that deck picked. */
  startWith(deck: DeckId): void {
    this.picked = [], this.game = DECKS[deck].game, this.screen = "pick", this.away = true;
    this.pick(deck);
  }
  /** The place of a deck, to be won. */
  shows(deck: DeckId): void {
    this.acts.open(placeOf(deck));
  }
  private to(screen: Screen): void {
    this.screen = screen, this.menu.redraw(true);
  }
  /** One step back; false: it is at its first screen. */
  back(): boolean {
    if (this.screen === "list") return false;
    if (this.away && this.screen === "pick") return this.reset(), false;
    return this.to(this.screen === "pick" ? "way" : "list"), true;
  }
  /** « La Grande Arène »: one is chosen to be played, nothing is built there. On the page of a linked game, only those with its deck. */
  toPlay(): Node[] {
    const { menu, acts, progress } = this, game = acts.linked?.(), won = allWon();
    const all = this.arenas.list().filter((a) => a.complete), mine = game ? all.filter((a) => fits(game, a.decks)) : all;
    return [
      this.surprise(),
      h("h2", {}, "Mes arènes"),
      mine.length ? h("div", { class: "cards" }, ...mine.map((a) => arenaCell(a, menu, acts, progress, acts.note?.(a), won, game))) : h("p", { class: "note" }, game && all.length ? `Aucune de tes arènes ne va à ce jeu. ${LACKS[game]}.` : "Tes arènes seront ici."),
      menu.button("to-build", acts.toBuild, glyph("hammer"), h("span", {}, all.length ? "Mes belles arènes" : "Construis ta première arène")),
    ];
  }
  private surprise = (): HTMLElement => this.wide("", "redo", "Arène surprise", "Choisis tes decks, ou tout au hasard", "play", () => {
    const game = this.acts.linked?.();
    if (game) this.surpriseGame = BASED[game][0];
    this.seed = seedNow(), this.compose();
  });
  /** The surprise, composed in a sheet: four slots (three for the arena, one en plus), the games, the decks of the game shown. */
  private compose(): void {
    const { menu, level } = this, own = this.ownAll(), picked = this.surprised = this.surprised.filter((d) => own.includes(d));
    const has = (g: ActionId) => own.some((d) => DECKS[d].game === g), shown = this.surpriseGame = has(this.surpriseGame) ? this.surpriseGame : ACTIONS.find(has) ?? this.surpriseGame;
    // (a linked game: a slot is kept for the deck it lives on)
    const game = this.acts.linked?.(), wants = game && !fits(game, picked) ? game : undefined, stuck = !!wants && picked.length >= MANY;
    const surprise = game ? surpriseFor(game, this.seed, own, level, picked) : surpriseOf(this.seed, own, level, picked);
    if (enough(own)) this.acts.prepare(surprise);
    const go = menu.button("main go", () => this.acts.play(surprise), glyph("play"), h("span", {}, "Lancer l’arène surprise"));
    go.disabled = !enough(own) || stuck;
    menu.sheet("Arène surprise",
      h("div", { class: "board" }, this.hardness(level)),
      h("div", { class: "slots" }, ...Array.from({ length: MANY }, (_, i) => this.surpriseSlot(picked[i], i, wants && i === picked.length ? SLOT[wants] : undefined))),
      h("div", { class: "five" }, ...ACTIONS.map((g) => this.surpriseGameButton(g, own, picked))),
      h("div", { class: "cards" }, ...DECK_IDS.filter((d) => DECKS[d].game === shown).map((d) => own.includes(d) ? this.surpriseCard(d, picked) : this.toWin(d))),
      stuck ? h("p", { class: "missing" }, `${LACKS[wants!]} : retire une carte`) : h("p", { class: "note" }, wants ? `${LACKS[wants]}. Les cases vides sont tirées au hasard` : "Les cases vides sont tirées au hasard"),
      enough(own) ? null : h("p", { class: "missing" }, `Il te faut ${FEW} decks. Encore ${FEW - own.length} à gagner.`),
      go);
  }
  /** A slot of the surprise: its deck, with a ✕ to take that slot out (by its place); an empty one says what it gets. */
  private surpriseSlot(id: DeckId | undefined, i: number, must?: string): HTMLElement {
    const extra = i >= FEW;
    if (!id) return h("div", { class: `slot${extra ? " extra" : ""}` }, h("b", {}, extra && !must ? "+" : "?"), h("small", {}, must ?? (extra ? "En plus" : "Au hasard")));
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
  /** A deck one has not yet: shut, and a press shows its place, to be won. */
  private toWin(id: DeckId): HTMLElement {
    const { name, age } = DECKS[id];
    return this.menu.button("card deck shut", () => this.shows(id),
      h("span", { class: "view" }, h("img", { src: `img/${id}.png`, alt: "", loading: "lazy", draggable: false }), h("em", {}, `Âge ${age}`), h("span", { class: "bolt" }, glyph("lock"))),
      h("b", {}, name), h("small", {}, "Gagne 1 étoile"));
  }
  /** How hard the surprise is. */
  private hardness(now: Track): HTMLElement {
    const [axis] = AXES, { menu } = this;
    const tile = (id: Track, look: string, sign: Node, name: string) => {
      const on = id === now, b = menu.button(`tile ${look}${on ? " on" : ""} has`, () => (this.arenas.level = id, this.compose()), sign, h("span", {}, name));
      return b.setAttribute("aria-pressed", String(on)), b;
    };
    return h("div", { class: "line four", attrs: { role: "group", "aria-label": axis.name } }, h("small", {}, glyph(axis.glyph), axis.name), ...LEVEL_IDS.map((id, i) => tile(id, "", picture(id), axis.all[i].name)),
      ...(this.acts.solid?.() ? [] : [tile("3d", "tint4", glyph("eye"), "3D")]));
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
  /** « Mes belles arènes »: the decks, the documentation, a new arena, a surprise, then all those one has. */
  private list(): Node[] {
    const { menu, acts, progress } = this, mine = this.arenas.list(), won = allWon();
    return [
      this.wide(" stock-to", "cards", "Mes decks", `${this.own.length} gagnés sur ${DECK_IDS.length}`, "arrow", () => this.to("stock")),
      this.wide(" docs-to", "book", "Documentation", "Armes, monstres, objets et règles", "arrow", () => acts.docs()),
      this.wide(" new", "hammer", "Nouvelle arène", "Avec 3 ou 4 de tes decks", "arrow", () => mine.length >= MOST_ARENAS ? menu.toast(`${MOST_ARENAS} arènes : supprimes-en une`) : (this.picked = [], this.game = "dungeon", this.to("way"))),
      this.surprise(),
      h("h2", {}, "Mes arènes"),
      ...(mine.length ? [h("div", { class: "cards" }, ...mine.map((a) => arenaCell(a, menu, acts, progress, undefined, won)))] : [h("p", { class: "note" }, "Tes arènes seront ici.")]),
    ];
  }
  /** A deck of « Mes decks »: its picture, its things building by building (shut until its tier is won), its place and the documentation. */
  private deck(id: DeckId): void {
    const { menu, progress } = this, { name, age, says, game } = DECKS[id], tier = progress.tierOf(id);
    const ranks = ["shut", "bronze", "silver", "gold"], has = (c: Carried) => ranks.indexOf(tier) >= ranks.indexOf(c.tier);
    const buildings = new Map<string, Carried[]>();
    for (const c of carriedOf(id)) (buildings.get(c.target) ?? buildings.set(c.target, []).get(c.target)!).push(c);
    // (a thing that opens a bonus in another game of the arenas says so, with its sign)
    const opens = (c: Carried) => opensOf(c.item).map((l) => h("small", { class: "opens", style: { "--face": FACES[l.game].color } }, glyph(FACES[l.game].glyph), `${FACES[l.game].short} : ${l.name}`));
    menu.sheet(name,
      h("div", { class: "cover" }, h("img", { src: `img/${id}.png`, alt: "", draggable: false }), h("span", {}, `Âge ${age}`), h("p", {}, says)),
      h("p", { class: `deck-line ${tier}`, style: { "--sign": FACES[game].color } }, glyph(FACES[game].glyph), h("span", {}, tier === "shut" ? "Deck à gagner" : `Deck ${TIER_NAMES[tier].toLowerCase()}`, tier === "shut" ? null : h("small", {}, "Pour toutes tes arènes"))),
      h("div", { class: "deck-things" }, ...[...buildings.values()].map((all) => h("section", {},
        h("h3", {}, all[0].building, has(all[0]) ? null : h("small", {}, glyph("lock"), `Deck ${TIER_NAMES[all[0].tier].toLowerCase()}`)),
        ...all.map((c) => itemCard(c.item, !has(c), ...opens(c)))))),
      menu.button("main go", () => this.shows(id), glyph("play"), h("span", {}, "Jouer son lieu")),
      menu.button("see-docs", () => this.acts.docs(id), glyph("book"), h("span", {}, "Voir dans la documentation")));
  }
  private wide = (look: string, sign: string, name: string, says: string, end: string, press: () => void): HTMLElement =>
    this.menu.button(`surprise${look}`, press, h("i", { class: "sign" }, glyph(sign)), h("span", {}, h("b", {}, name), h("small", {}, says)), glyph(end));

  // ---- all the decks
  /** Game by game, with their stars; a press shows what the deck brings. */
  private stock(): Node[] {
    const { menu, progress, own } = this;
    return [
      h("p", { class: "note" }, `${own.length} deck${own.length > 1 ? "s" : ""} gagné${own.length > 1 ? "s" : ""}. Gagné une fois, c’est pour de bon.`),
      ...ACTIONS.flatMap((g) => {
        const all = DECK_IDS.filter((d) => DECKS[d].game === g);
        return [
          h("h3", { class: "of-game", style: { "--sign": GAME_SIGNS[g].color } }, glyph(GAME_SIGNS[g].glyph), GAMES[g].name, h("small", {}, `${all.filter((d) => own.includes(d)).length}/${all.length}`)),
          h("div", { class: "stock" }, ...all.map((d) => {
            const tier = progress.tierOf(d), shut = tier === "shut";
            return menu.button(`card ${tier}`, () => this.deck(d),
              h("span", { class: "view" }, h("img", { src: `img/${d}.png`, alt: "", loading: "lazy", draggable: false }), shut ? h("span", { class: "bolt" }, glyph("lock")) : null),
              h("b", {}, DECKS[d].name), starRow(progress.all ? 7 : progress.of(d).stars));
          })),
        ];
      }),
    ];
  }

  // ---- a new arena: how one wants to play it
  private where(): Node[] {
    const { menu, way } = this, n = this.ownAll().length, can = enough(this.ownAll()), next = menu.button("main go", () => this.to("pick"), glyph("cards"), h("span", {}, "Choisir les decks", h("small", {}, `${n} de tes decks y vont`)));
    next.disabled = !can;
    return [
      h("p", { class: "goal" }, "Comment veux-tu y jouer ?"),
      h("div", { class: "board" }, ...AXES.slice(1).map((axis) => h("div", { class: "line", attrs: { role: "group", "aria-label": axis.name } }, h("small", {}, glyph(axis.glyph), axis.name),
        ...axis.all.map((o) => {
          const on = way[axis.id] === o.id, b = menu.button(`tile${on ? " on" : ""} has`, () => (this.way = { ...way, [axis.id]: o.id } as Way, menu.redraw()), picture(o.id), h("span", {}, o.name));
          return b.setAttribute("aria-pressed", String(on)), b;
        })))),
      can ? h("p", { class: "note" }, "Tous tes decks vont partout. La difficulté se choisit au moment de jouer.") : h("p", { class: "missing" }, `Il te faut ${FEW} decks. Gagne une étoile de plus.`),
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
      h("p", { class: "goal" }, saysOfWay(way).split(" · ").slice(1).join(" · ")),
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
    const { name, age, twist } = DECKS[id], tier = this.progress.tierOf(id), shut = tier === "shut", on = picked.includes(id);
    const el = this.menu.button(`card deck${on ? " picked" : ""}${shut ? " shut" : ""}`, () => shut ? this.shows(id) : this.pick(id),
      h("span", { class: "view" }, h("img", { src: `img/${id}.png`, alt: "", loading: "lazy", draggable: false }), h("em", {}, `Âge ${age}`), shut ? h("span", { class: "bolt" }, glyph("lock")) : on ? h("i", { class: "tick" }, glyph("check")) : null),
      h("b", {}, name), h("small", { class: shut ? "" : `deck-tier ${tier}` }, shut ? "Gagne 1 étoile" : `Deck ${TIER_NAMES[tier].toLowerCase()}`), shut ? null : h("small", {}, twist));
    return el.setAttribute("aria-pressed", String(on)), el;
  }
  /** A deck is in or out (no deck twice); several decks of one game may be in. Then the next game that has a deck. */
  private pick(id: DeckId): void {
    const { picked } = this, { game } = DECKS[id];
    if (picked.includes(id)) this.picked = picked.filter((o) => o !== id), this.game = game;
    else if (picked.length >= MANY) return this.menu.toast(`${MANY} decks au plus : retires-en un en haut`);
    else {
      this.picked = [...picked, id];
      const free = ACTIONS.filter((g) => !this.picked.some((d) => DECKS[d].game === g) && this.ownAll().some((d) => DECKS[d].game === g));
      if (this.picked.length < FEW && free.length) this.game = free.find((g) => ACTIONS.indexOf(g) > ACTIONS.indexOf(game)) ?? free[0];
    }
    this.menu.redraw();
  }
  private start(decks: DeckId[]): void {
    const { way } = this, seed = seedNow(), pieces = deal(decks, Object.fromEntries(decks.map((d) => [d, this.progress.tierOf(d)])), seed);
    this.reset(), this.acts.build(newArena(this.arenas.list(), decks, pieces, seed, Date.now(), way));
  }
}
