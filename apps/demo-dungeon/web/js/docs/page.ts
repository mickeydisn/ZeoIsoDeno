/// <reference lib="dom" />
/**
 * The page « Documentation »: an album of cards to collect, with three ways in (by deck, by family, in the arenas), a search
 * over all, and one sheet for a thing, the same wherever it is pressed. What is shown comes from album.ts.
 */
import { h } from "../../../../../libs/web/dom.ts";
import { DECKS } from "../decks/decks.ts";
import { deckOf } from "../decks/mine.ts";
import { ACTIONS, type ArenaSave, type DeckId, type DeckTier } from "../decks/types.ts";
import { glyph } from "../ending.ts";
import { opensOf } from "../items/links.ts";
import { itemBadge, itemCard, KIND_COLORS } from "../items/view.ts";
import { type FaceId, FACES } from "../meta/faces.ts";
import { plural } from "../shared/plural.ts";
import { type ArenaPlace, ARENAS, buildingsOf, countOf, decksOf, decksWith, families, GRAND, grouped, type Group, inArena, isWon, missing, search, shared, type There, type Thing, thingNamed } from "./album.ts";
import { type KindId, KINDS } from "./book.ts";
import { alwaysIn, arenasWith, decksFor, type Found, gamesWith, type Play } from "./yours.ts";

type Button = (look: string, press: () => void, ...inside: (Node | string | null)[]) => HTMLButtonElement;
/** What the menus give the page. */
export interface DocsHelp {
  tierOf(id: DeckId): DeckTier;
  /** Whether the place of a deck can be played now. */
  reachable(id: DeckId): boolean;
  sheet(title: string, ...inside: (Node | null)[]): void;
  /** What comes back when the sheet now open (or the one it opens) is shut. */
  under(back: () => void): void;
  /** The place of a deck, to win it. */
  play(id: DeckId): void;
  /** One's arenas, and the sheet of one with that game chosen. */
  arenas(): readonly ArenaSave[];
  openArena(arena: ArenaSave, game: Play): void;
  /** A new arena, that deck picked. */
  build(id: DeckId): void;
  /** To « Mes belles arènes ». */
  mine(): void;
}
const TABS = [["decks", "cards", "Par deck"], ["families", "grid", "Par famille"], ["arenas", "arena", "Dans tes arènes"]] as const;
/** Where one is in the album; `mine`: the arena one looks through in « Dans tes arènes » (none: all that can be). */
interface State { tab: typeof TABS[number][0]; asked: string; deck?: DeckId; kind?: KindId; by: "game" | "age"; place: ArenaPlace; mine?: string }

const sign = (id: FaceId): HTMLElement => {
  const el = glyph(FACES[id].glyph);
  return el.style.color = FACES[id].color, el.setAttribute("role", "img"), el.setAttribute("aria-label", FACES[id].short), el;
};
const signs = (ids: readonly FaceId[]): HTMLElement => h("span", { class: "alb-signs" }, ...ids.map(sign));
const cover = (id: DeckId): HTMLElement => h("img", { src: `img/${id}.png`, alt: "", loading: "lazy", draggable: false });

export class Docs {
  private now: State = { tab: "decks", asked: "", by: "game", place: "arena" };
  private body = h("div", { class: "alb-body" });
  constructor(private button: Button, private help: DocsHelp) {}

  /** The pages of the album one came down from, and how far they were scrolled. */
  private trail: { state: State; top: number }[] = [];
  /** Opens the album where it was left, or at a deck. */
  at(deck?: DeckId): void {
    if (deck) this.trail = [], this.now = { ...this.now, tab: "decks", asked: "", deck, kind: undefined };
  }
  /** One step back inside the album; false: it is where one came in. */
  back(): boolean {
    if (this.now.asked) return this.asks.value = "", this.now = { ...this.now, asked: "" }, this.fill(), true;
    const was = this.trail.pop();
    if (!was) return false;
    this.now = was.state, this.fill(), this.scroll(was.top);
    return true;
  }
  nodes(): Node[] {
    const tabs = TABS.map(([tab, icon, name]) => this.button("alb-tab", () => (this.trail = [], this.asks.value = "", this.go({ tab, asked: "", deck: undefined, kind: undefined })), glyph(icon), h("span", {}, name)));
    this.tabs = tabs;
    this.asks.value = this.now.asked;
    this.fill();
    return [h("div", { class: "alb-bar" }, h("div", { class: "alb-tabs", attrs: { role: "group", "aria-label": "Ranger" } }, ...tabs), this.asks), this.body];
  }
  private tabs: HTMLElement[] = [];
  private asks = h("input", { type: "search", class: "alb-find", placeholder: "Chercher : épée, feu, courir…", attrs: { "aria-label": "Chercher", enterkeyhint: "search" }, oninput: () => (this.now.asked = this.asks.value, this.fill()) });

  private scroll(top?: number): number {
    const page = this.body.closest(".page");
    if (page && top !== undefined) page.scrollTop = top;
    return page?.scrollTop ?? 0;
  }
  /** Somewhere else in the album, from its top. */
  private go(more: Partial<State>): void {
    if (more.deck || more.kind) this.trail.push({ state: this.now, top: this.scroll() });
    this.now = { ...this.now, ...more }, this.fill(), this.scroll(0);
  }
  private fill(): void {
    const { tab, asked } = this.now;
    this.tabs.forEach((b, i) => b.setAttribute("aria-pressed", String(!asked && TABS[i][0] === tab)));
    this.body.replaceChildren(...asked.trim() ? this.found(asked) : tab === "decks" ? this.byDeck() : tab === "families" ? this.byFamily() : this.inArenas());
  }
  /** « Tous les decks » and the like: the page one came down from, else the whole of it. */
  private up(says: string, more: Partial<State>): HTMLElement {
    return this.button("alb-back", () => void (this.back() || this.go(more)), glyph("arrow"), says);
  }
  /** A thing as a small card: a press opens its sheet. */
  private chip(t: Thing): HTMLElement {
    return this.button(`alb-chip${shared(t) ? " shared" : ""}`, () => this.open(t), itemBadge(t), h("span", {}, h("b", {}, t.name), signs(t.games)));
  }
  private chips(list: readonly Thing[]): HTMLElement {
    return h("div", { class: "alb-chips" }, ...list.map((t) => this.chip(t)));
  }
  private found(asked: string): Node[] {
    const list = search(asked);
    return [h("p", { class: "alb-says", attrs: { role: "status" } }, list.length ? `${list.length} ${plural(list.length, "chose")}` : "Rien de ce nom : essaie un autre mot"), this.chips(list)];
  }

  // ---- by deck
  private byDeck(): Node[] {
    const { deck } = this.now;
    if (deck) return this.oneDeck(deck);
    return [
      h("p", { class: "alb-says" }, "Gagne un deck dans son lieu : ses choses sont à toi. Puis joue avec, dans une arène."),
      ...ACTIONS.map((g) => {
        const all = decksOf(g).map((id) => ({ id, ...countOf(id, this.help.tierOf(id)) })), sum = (key: "won" | "all") => all.reduce((n, d) => n + d[key], 0);
        return h("section", { class: "alb-game", style: { "--sign": FACES[g].color } },
          h("h2", {}, sign(g), FACES[g].name, h("small", {}, `${sum("won")}/${sum("all")}`)),
          h("div", { class: "alb-covers" }, ...all.map((d) => this.button(`alb-cover${d.won === d.all ? " full" : d.won ? "" : " none"}`, () => this.go({ deck: d.id }),
            cover(d.id), h("b", {}, DECKS[d.id].name), h("small", {}, `Âge ${DECKS[d.id].age}`), h("em", {}, `${d.won}/${d.all}`)))));
      }),
    ];
  }
  private oneDeck(id: DeckId): Node[] {
    const { name, game, age, says } = DECKS[id], tier = this.help.tierOf(id), { won, all } = countOf(id, tier);
    const holds = this.help.arenas().filter((a) => a.complete && a.decks.includes(id));
    return [
      this.up("Tous les decks", { deck: undefined }),
      h("div", { class: "alb-head", style: { "--sign": FACES[game].color } }, cover(id), h("div", {}, h("h2", {}, sign(game), name), h("p", {}, `Âge ${age} · ${says}`), h("b", {}, `${won}/${all} choses à toi`)),
        this.button("main alb-play", () => this.help.play(id), glyph("play"), tier === "shut" ? "Gagner ce deck" : "Rejouer son lieu")),
      h("h2", {}, "Dans tes arènes"),
      holds.length ? h("div", { class: "alb-arenas" }, ...holds.map((a) => this.arena(a, [], () => this.help.openArena(a, "arena"))))
        : tier === "shut" ? h("p", { class: "alb-says" }, "Gagne-le, puis construis une arène avec.") : this.buildWith(id),
      h("h2", {}, "Ses bâtiments"),
      h("div", { class: "alb-buildings" }, ...buildingsOf(id, tier).map((b) => h("section", { class: `alb-building${b.open ? "" : " shut"}` },
        h("div", { class: "alb-title" }, glyph(b.open ? "check" : "lock"), h("h3", {}, b.name), b.open ? null : h("small", {}, missing(b.tier)), b.open ? null : this.button("alb-play", () => this.help.play(id), glyph("play"), "Gagner")),
        ...b.things.map((t) => this.button("alb-card", () => this.open(t), itemCard(t, !b.open))),
      ))),
    ];
  }

  // ---- one's arenas
  /** An arena of one's own: its decks, its name, the games where the thing looked at is. */
  private arena(a: ArenaSave, games: readonly Play[], press: () => void): HTMLElement {
    const b = this.button("alb-arena", press, h("span", { class: "decks-of" }, ...a.decks.map(deckOf)), h("b", {}, a.name), games.length ? signs(games) : null, glyph("arrow"));
    return b.setAttribute("aria-label", games.length ? `${a.name} : ${games.map((g) => FACES[g].name).join(", ")}` : a.name), b;
  }
  private buildWith(id: DeckId, says?: string): HTMLElement {
    return this.button("main alb-go", () => this.help.build(id), glyph("hammer"), h("span", {}, "Construire une arène avec ce deck", h("small", {}, says ? `${DECKS[id].name} · ${says}` : DECKS[id].name)));
  }

  // ---- by family
  private byFamily(): Node[] {
    const { kind, by } = this.now, all = families();
    if (!kind) {
      return [h("div", { class: "alb-tiles" }, ...all.map((f) => this.button("alb-tile", () => this.go({ kind: f.kind }), glyph(KINDS[f.kind].sign), h("b", {}, f.name), h("em", {}, String(f.things.length))))
        .map((el, i) => (el.style.setProperty("--kind", KIND_COLORS[all[i].kind]), el)))];
    }
    const family = all.find((f) => f.kind === kind)!;
    const title = (g: Group): (Node | string)[] => g.id === "shared" ? [glyph("people"), "Dans plusieurs jeux"] : g.game ? [sign(g.game), FACES[g.game].name] : [g.age ? `Âge ${g.age}` : "Sans âge"];
    const way = (to: State["by"], says: string) => {
      const b = this.button("alb-way", () => this.go({ by: to }), says);
      return b.setAttribute("aria-pressed", String(by === to)), b;
    };
    return [
      this.up("Toutes les familles", { kind: undefined }),
      h("div", { class: "alb-title" }, h("h2", { class: "alb-name", style: { color: KIND_COLORS[kind] } }, glyph(KINDS[kind].sign), family.name), way("game", "Par jeu"), way("age", "Par âge")),
      ...grouped(family.things, by).flatMap((g) => [h("h3", {}, ...title(g), h("small", {}, String(g.things.length))), this.chips(g.things)]),
    ];
  }

  // ---- in the arenas
  private inArenas(): Node[] {
    const { place } = this.now, mine = this.help.arenas().filter((a) => a.complete), foundry = place === "foundry";
    const picked = foundry ? undefined : mine.find((a) => a.id === this.now.mine);
    const game = foundry ? undefined : place as Play;
    const list = inArena(place).map((o) => ({ o, n: game ? arenasWith(o.thing.key, mine).filter((f) => f.games.includes(game)).length : 0 }))
      .filter(({ o }) => !picked || gamesWith(o.thing.key, picked).includes(game!));
    const says: Record<ArenaPlace, string> = {
      arena: "Les choses de tes decks, les mêmes : ce que porte un bâtiment posé est dans l’arène.",
      city: "Un pouvoir y est si un bâtiment de l’arène porte la chose qui l’ouvre. Quelques-uns sont toujours là.",
      horde: "Un pouvoir y est si un bâtiment de l’arène porte la chose qui l’ouvre, ou une chose de la bonne sorte.",
      foundry: "La Fonderie : tes decks donnent les bâtiments et les produits ; ses machines viennent avec les commandes.",
    };
    const way = (id: string | undefined, name: string) => {
      const b = this.button("alb-way", () => this.go({ mine: id }), name);
      return b.setAttribute("aria-pressed", String(picked?.id === id)), b;
    };
    return [
      h("div", { class: "alb-places", attrs: { role: "group", "aria-label": "Jeu" } }, ...ARENAS.map((id) => {
        const b = this.button("alb-place", () => this.go({ place: id }), glyph(FACES[id].glyph), h("span", {}, FACES[id].short));
        return b.style.setProperty("--sign", FACES[id].color), b.setAttribute("aria-pressed", String(id === place)), b;
      })),
      ...(foundry ? [] : mine.length ? [h("div", { class: "alb-mine", attrs: { role: "group", "aria-label": "Mon arène" } }, way(undefined, "Toutes"), ...mine.map((a) => way(a.id, a.name)))]
        : [h("p", { class: "alb-says" }, "Tu n’as pas encore d’arène : voici tout ce qu’on peut y avoir."), this.button("alb-go", () => this.help.mine(), glyph("hammer"), h("span", {}, "Mes belles arènes"))]),
      h("p", { class: "alb-says" }, picked ? `Ce que « ${picked.name} » a dans ${FACES[place].name}.` : says[place]),
      picked ? this.arena(picked, [game!], () => this.help.openArena(picked, game!)) : null,
      ...(place === "arena" && !picked ? GRAND.map((part) => h("details", { class: "alb-rules" }, h("summary", {}, part.title), h("ul", {}, ...part.lines.map((l) => h("li", {}, l.game ? sign(l.game) : glyph("arena"), h("span", {}, l.says)))))) : []),
      h("div", { class: "alb-there" }, ...list.map(({ o, n }) => this.there(o, game && mine.length && !picked ? n : undefined))),
      picked && !list.length ? h("p", { class: "alb-says" }, "Rien ici avec cette arène.") : null,
    ].filter((n): n is HTMLElement => !!n);
  }
  /** What is in an arena game: what opens it, and the decks that have that. */
  private there({ thing, says, link, from, decks, sorts }: There, has?: number): HTMLElement {
    const named = (list: Thing[]) => list.flatMap((f) => [itemBadge(f), h("i", {}, f.name)]), more = from.filter((f) => f.key !== thing.key);
    const opens = link === "own" ? this.now.place === "city" ? h("span", { class: "alb-link" }, "Toujours là") : null
      : h("span", { class: `alb-link ${link}` }, link === "same" ? more.length ? "La même chose, ou" : "La même chose" : "Variante de", ...named(link === "same" ? more : from));
    return this.button(`alb-one${shared(thing) ? " shared" : ""}${has === 0 ? " none" : ""}`, () => this.open(thing),
      itemCard({ kind: thing.kind, name: thing.name, says }, false, has === undefined ? null : h("span", { class: "alb-have" }, has ? `Dans ${has} de tes arènes` : "Dans aucune de tes arènes"), opens, sorts ? h("span", { class: "alb-link" }, h("i", {}, `Aussi : ${sorts.join(", ").toLowerCase()}`)) : null,
        decks.length ? h("span", { class: "alb-decks" }, ...decks.slice(0, 5).map(cover), h("i", {}, `${decks.length} ${plural(decks.length, "deck")}`)) : null,
        shared(thing) ? h("span", { class: "alb-many" }, signs(thing.games), `${thing.games.length} jeux`) : null));
  }

  // ---- the one sheet of a thing
  /** `under`: the sheet it was opened from, that comes back when this one is shut. */
  private open(t: Thing, under?: () => void): void {
    const uses = [...new Set(t.uses.map((u) => u.says))].map((says) => ({ says, games: [...new Set(t.uses.filter((u) => u.says === says).map((u) => u.game))] }));
    const others = [...new Set(t.uses.flatMap((u) => u.as ?? []))], decks = decksWith(t.key), opens = opensOf(t);
    const here = () => this.open(t, under);
    const row = (...inside: (Node | string | null)[]) => h("div", { class: "alb-row" }, ...inside);
    this.help.sheet(t.name,
      h("div", { class: "alb-big", style: { "--kind": KIND_COLORS[t.kind] } }, itemBadge(t), h("b", {}, KINDS[t.kind].name), signs(t.games)),
      ...this.playWith(t, here),
      t.note ? h("p", { class: "alb-note" }, t.note) : null,
      h("div", { class: "alb-uses" }, ...uses.map((u) => row(signs(u.games), h("span", {}, u.says)))),
      others.length ? h("p", {}, `Aussi appelé : ${others.join(", ")}`) : null,
      h("h2", {}, decks.length ? "Dans ces bâtiments" : "Dans aucun deck"),
      decks.length ? h("div", { class: "alb-uses" }, ...decks.map(({ deck, buildings, tier }) => {
        const won = isWon(this.help.tierOf(deck), tier);
        return row(cover(deck), h("span", {}, h("b", {}, DECKS[deck].name), h("small", {}, `${buildings.join(", ")} · ${won ? "à toi" : missing(tier)}`)),
          won ? glyph("check") : this.button("alb-play", () => (this.help.play(deck), this.help.under(here)), glyph("play"), "Gagner ce deck"));
      })) : h("p", {}, `Elle se trouve dans ${t.games.map((g) => FACES[g].name).join(", ")}.`),
      opens.length ? h("h2", {}, "Ce qu’elle ouvre") : null,
      opens.length ? h("div", { class: "alb-uses" }, ...opens.map((l) => {
        const to = thingNamed(l.name);
        return this.button("alb-row", () => to && this.open(to, here), sign(l.game), h("span", {}, h("b", {}, to?.name ?? l.name), h("small", {}, `${FACES[l.game].name} · ${l.same ? "la même chose" : "une variante"}`)), glyph("arrow"));
      })) : null,
      ...this.openedBy(t, here),
    );
    if (under) this.help.under(under);
  }
  /** First of the sheet: one's arenas that have it; none: how to get one. */
  private playWith(t: Thing, here: () => void): Node[] {
    const all = this.help.arenas().filter((a) => a.complete), found: Found<ArenaSave>[] = arenasWith(t.key, all);
    const { tab, place, asked } = this.now, prefer = !asked && tab === "arenas" && place !== "foundry" ? place as Play : undefined;
    const ways = decksFor(t.key), always = alwaysIn(t.key), machine = t.games.includes("foundry"), title = h("h2", {}, "Joue avec, dans tes arènes");
    const says = (line: string) => h("p", { class: "alb-says" }, line);
    const foundry = machine ? [says("La Fonderie ne dépend pas de tes decks : elle s’y ouvre avec les commandes.")] : [];
    if (found.length) {
      return [title, ...always.map((g) => says(`Toujours là dans ${FACES[g].name}.`)), h("div", { class: "alb-arenas" }, ...found.map(({ arena, games }) =>
        this.arena(arena, games, () => (this.help.openArena(arena, prefer && games.includes(prefer) ? prefer : games[0]), this.help.under(here))))), ...foundry];
    }
    if (always.length) return [title, says(`Toujours là dans ${always.map((g) => FACES[g].name).join(", ")} : il te faut une arène.`), this.button("alb-go", () => this.help.mine(), glyph("hammer"), h("span", {}, "Mes belles arènes"))];
    if (!ways.length) return [title, ...(machine ? foundry : [says(`Elle ne va pas dans les arènes : on la trouve dans ${t.games.map((g) => FACES[g].name).join(", ")}.`)])];
    const none = says(all.length ? "Aucune de tes arènes ne l’a." : "Tu n’as pas encore d’arène.");
    const ready = ways.find((w) => isWon(this.help.tierOf(w.deck), w.tier));
    // (to be won: a place that is open first)
    const next = ways.find((w) => this.help.reachable(w.deck)) ?? ways[0];
    const offer = ready ? this.buildWith(ready.deck, `pose « ${ready.buildings[0]} »`)
      : this.button("main alb-go", () => (this.help.play(next.deck), this.help.under(here)), glyph("play"), h("span", {}, "Gagner ce deck", h("small", {}, `${DECKS[next.deck].name} · ${missing(next.tier)}`)));
    return [title, none, offer, ...foundry];
  }
  /** In the games played in arenas: what opens it there. */
  private openedBy(t: Thing, here: () => void): Node[] {
    const rows = (["city", "horde"] as const).flatMap((place) => inArena(place).filter((o) => o.thing.key === t.key && o.link !== "own").flatMap((o) => o.from.filter((f) => f.key !== t.key).map((f) => ({ place, f }))));
    return rows.length ? [h("h2", {}, "Ce qui l’ouvre"), h("div", { class: "alb-uses" }, ...rows.map(({ place, f }) => this.button("alb-row", () => this.open(f, here), itemBadge(f), h("span", {}, h("b", {}, f.name), h("small", {}, `Dans ${FACES[place].name}`)), glyph("arrow"))))] : [];
  }
}
