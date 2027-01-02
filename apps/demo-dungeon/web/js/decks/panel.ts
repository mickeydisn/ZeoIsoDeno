/// <reference lib="dom" />
/**
 * What lies over an arena while one builds it (screen C): how large it is and what one will meet there at the top; under the
 * thumbs the ways of building, and what throws the rest at once; the signs of what comes from where, over the ground. It only shows: build.ts decides.
 */
import type { Room } from "../scene.ts";
import { h } from "../../../../../libs/web/dom.ts";
import { glyph } from "../ending.ts";
import { type Counts, countOf, NONE } from "../grand/counts.ts";
import { DECKS } from "./decks.ts";
import { LEAST } from "./hand.ts";
import type { Mark } from "./marks.ts";
import { SIZE_NAMES } from "./mine.ts";
import type { Need } from "./needs.ts";
import type { Shot } from "./shots.ts";
import { GAME_SIGNS, saysOf, SIGNS } from "./signs.ts";
import { type ActionId, type ArenaSize, type DeckId, type DeckPiece, SIZES_AT, sizeOf, WAYS } from "./types.ts";

export type Mode = "cards" | "hand";
export interface PanelMoves { back(): void; mode(m: Mode): void; add(target: string): void; fill(): void; undo(): void; needs(): void; finish(): void }
/** `blocks`: the buildings; `most`: as many as there may be; `any`: there is something to take away. */
export interface Standing { needs: Need[]; counts: Counts | null; blocks: number; most: number; any: boolean; done: boolean; busy: boolean }
export type Seen = (x: number, y: number, z: number) => [number, number];

const MODES: [Mode, string, string][] = [["cards", "cards", "Par cartes"], ["hand", "flag", "À la main"]];
const SIZES = Object.keys(SIZES_AT) as ArenaSize[];
const button = (look: string, press: () => void, ...inside: (Node | string | null)[]) => h("button", { type: "button", class: look, onclick: press }, ...inside);
const lower = (s: string) => s[0].toLowerCase() + s.slice(1);

export class BuildPanel {
  readonly el = h("div", { class: "build-ui" });
  private marks = h("div", { class: "marks-layer" });
  private title = h("h1", {});
  private size = h("div", { class: "size-bar", attrs: { role: "img" } });
  private dice: HTMLButtonElement;
  private meets = h("div", { class: "meets" });
  private eye: HTMLButtonElement;
  private top: HTMLElement;
  private bottom: HTMLElement;
  private says: HTMLButtonElement;
  private zone = h("div", { class: "zone" });
  private tabs = h("div", { class: "modes" });
  private back: HTMLButtonElement;
  private done: HTMLButtonElement;
  readonly veil = h("div", { class: "veil", hidden: true });
  private shots = new Map<string, HTMLCanvasElement>();
  private shown: { m: Mark; el: HTMLElement }[] = [];
  private marked = true;
  private decks: DeckId[] = [];
  /** Said for a moment, over what is lacking. */
  private news = "";
  private lacks = "";

  constructor(private move: PanelMoves) {
    const out = button("sq back-out", () => move.back(), glyph("arrow"));
    out.setAttribute("aria-label", "Retour");
    this.dice = button("dice", () => move.fill(), glyph("redo"), h("span", {}, "Compléter au hasard"));
    this.eye = button("sq eye on", () => this.toggle(), glyph("eye"));
    this.eye.setAttribute("aria-label", "Les signes au sol");
    this.back = button("sq", () => move.undo(), glyph("undo"));
    this.back.setAttribute("aria-label", "Enlever le dernier bloc");
    this.says = button("says", () => move.needs());
    this.done = button("main", () => move.finish(), glyph("check"), h("span", {}, "Terminer"));
    this.top = h("header", {}, h("div", { class: "line-one" }, out, h("div", { class: "named" }, this.title), this.eye), this.size, this.meets);
    this.bottom = h("footer", {}, h("div", { class: "deeds" }, this.back, this.says, this.done), this.zone, h("div", { class: "ways-at" }, this.tabs, this.dice));
    this.veil.addEventListener("click", (e) => e.target === this.veil && this.close());
    this.el.append(this.marks, this.top, this.bottom, this.veil);
  }
  /** Css px taken over the arena: above and below it, or on its right when the window lies (styles/lying.css). */
  get room(): Room {
    if (innerWidth > innerHeight) return { top: 16, bottom: 16, right: this.bottom.offsetWidth + 24 };
    return { top: this.top.offsetHeight + 24, bottom: this.bottom.offsetHeight + 24, right: 0 };
  }
  /** Another arena. */
  open(name: string, decks: DeckId[]): void {
    this.clear(), this.title.textContent = name, this.decks = decks;
  }
  /** Out of it: the pictures and the signs are freed. */
  clear(): void {
    for (const c of this.shots.values()) c.width = c.height = 0;
    this.shots.clear(), this.shown = [], this.marks.replaceChildren(), this.zone.replaceChildren(), this.close();
  }
  say(text: string): void {
    this.news = text, this.speaks();
  }
  private speaks(): void {
    this.says.textContent = this.news || this.lacks;
  }
  show(s: Standing, mode: Mode): void {
    const now = sizeOf(s.blocks), lack = s.needs.find((n) => !n.ok);
    this.lacks = s.busy ? "Construction…" : s.blocks < LEAST ? `Encore ${LEAST - s.blocks} bâtiment${LEAST - s.blocks > 1 ? "s" : ""} au moins` : lack ? lack.over ? lack.says : `Il manque : ${lower(lack.says)}` : s.blocks >= s.most ? "Elle est pleine" : "Prête, ou encore plus grande ?";
    this.says.classList.toggle("all-ok", s.done), this.speaks();
    // a part for each size it may reach, filled as it grows
    const from = [0, SIZES_AT.medium, SIZES_AT.large], ends = [SIZES_AT.medium, SIZES_AT.large, s.most].map((n) => Math.min(n, s.most));
    this.size.replaceChildren(...SIZES.filter((id) => SIZES_AT[id] <= s.most).map((id, i) => h("span", { class: s.blocks >= LEAST && id === now ? "on" : "" }, h("i", { class: "meter" }, h("i", { style: { width: `${Math.max(0, Math.min(1, (s.blocks - from[i]) / (ends[i] - from[i]))) * 100}%` } })), h("small", {}, SIZE_NAMES[id]))));
    this.size.setAttribute("aria-label", `Taille : ${SIZE_NAMES[now]}, ${s.blocks} bâtiments`);
    const games = [...new Set(this.decks.map((d) => DECKS[d].game))];
    this.meets.replaceChildren(...games.map((g) => this.meet(g, s.counts)));
    this.back.disabled = s.busy || !s.any, this.done.hidden = !s.done, this.done.disabled = s.busy, this.dice.disabled = s.busy || s.blocks >= s.most;
    this.zone.classList.toggle("busy", s.busy);
    this.tabs.replaceChildren(...MODES.map(([id, sign, name]) => {
      const b = button(id === mode ? "on" : "", () => this.move.mode(id), glyph(sign), h("span", {}, name));
      return b.setAttribute("aria-pressed", String(id === mode)), b;
    }));
  }
  /** What one will meet of a game. */
  private meet(game: ActionId, counts: Counts | null): HTMLElement {
    const { n, says, more } = countOf(game, counts ?? NONE);
    return h("div", { class: n ? "" : "none", style: { "--sign": GAME_SIGNS[game].color } }, glyph(GAME_SIGNS[game].glyph), h("b", {}, String(n)), h("span", {}, says, more ? h("small", {}, more) : null));
  }
  /** The cards: those of the turn or all the dealt pieces, with the streets. */
  offer(mode: Mode, pieces: readonly DeckPiece[], full: boolean): void {
    const was = this.zone.querySelector(".all")?.scrollLeft ?? 0, lead = h("p", { class: "lead" }, mode === "cards" ? "Touche une carte : le bâtiment et sa rue se posent" : "Touche le sol pour le drapeau, puis un bâtiment");
    const row = h("div", { class: mode === "cards" ? "turn" : "all" }, ...pieces.map((p) => this.card(p, full)));
    this.zone.replaceChildren(lead, row), row.scrollLeft = mode === "hand" ? was : 0;
  }
  private card(p: DeckPiece, full: boolean): HTMLButtonElement {
    const road = WAYS.includes(p.target), deck = this.decks.find((d) => DECKS[d].pieces.some((o) => o.target === p.target)), games = this.decks.map((d) => DECKS[d].game);
    // (what is of no use to the games of its decks is not told)
    const does = p.does.filter((e) => !SIGNS[e.id].game || games.includes(SIGNS[e.id].game!)).slice(0, 2);
    const b = button(`piece-card ${p.tier}`, () => this.move.add(p.target), h("span", { class: "shot", dataset: { id: p.target } }, road ? h("i", { class: `road ${p.target}` }) : this.shots.get(p.target) ?? null), h("strong", {}, p.name),
      h("small", {}, ...road ? ["Pour relier"] : does.map((e) => h("i", { style: { color: SIGNS[e.id].color } }, saysOf(e)))));
    if (deck) b.style.setProperty("--sign", GAME_SIGNS[DECKS[deck].game].color);
    b.disabled = full && !road;
    return b;
  }
  /** The picture of a piece has come. */
  shot(id: string, { w, h: tall, data }: Shot): void {
    const c = this.shots.get(id) ?? h("canvas") as HTMLCanvasElement;
    c.width = w, c.height = tall, c.getContext("2d")!.putImageData(new ImageData(data, w, tall), 0, 0);
    this.shots.set(id, c);
    this.zone.querySelector(`.shot[data-id="${id}"]`)?.replaceChildren(c);
  }

  // ---- the signs over the ground
  private toggle(): void {
    this.marked = !this.marked, this.marks.hidden = !this.marked, this.eye.classList.toggle("on", this.marked);
  }
  signs(marks: readonly Mark[]): void {
    // (a large arena has its water and its care everywhere: they would hide the rest)
    const many = marks.length > 20;
    this.marks.classList.toggle("many", many);
    this.shown = marks.filter((m) => !many || SIGNS[m.id].game).map((m) => ({ m, el: h("i", { class: "mark-on", style: { "--sign": SIGNS[m.id].color } }, h("i", { class: `glyph ${SIGNS[m.id].glyph}` })) }));
    this.marks.replaceChildren(...this.shown.map((s) => s.el));
  }
  /** At each picture: each over its block; those of one block side by side. */
  place(seen: Seen): void {
    if (!this.marked) return;
    const by = new Map<string, number>();
    for (const { m, el } of this.shown) {
      const at = `${Math.round(m.x)},${Math.round(m.y)}`, i = by.get(at) ?? 0, [x, y] = seen(m.x, m.y, m.z + 0.4);
      by.set(at, i + 1);
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y - i * 24)}px) translate(-50%, -100%)`;
    }
  }

  // ---- the sheets
  sheet(title: string, ...inside: (Node | null)[]): void {
    const shut = button("sq", () => this.close(), glyph("close"));
    shut.setAttribute("aria-label", "Fermer");
    this.veil.replaceChildren(h("section", { class: "sheet rises", attrs: { role: "dialog", "aria-label": title } }, h("div", { class: "head" }, h("h1", {}, title), shut), ...inside));
    this.veil.hidden = false;
  }
  close(): boolean {
    if (this.veil.hidden) return false;
    return this.veil.hidden = true, this.veil.replaceChildren(), true;
  }
}
