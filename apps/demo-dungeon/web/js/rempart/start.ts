/// <reference lib="dom" />
/**
 * Before, between and after the waves of « Le Rempart »: the sheets of « La Fonderie » (foundry/start.ts) for the building and
 * the pause, and the card of the end of « La Grande Arène » (grand/ending.ts).
 */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph, points } from "../ending.ts";
import { REMPART } from "./about.ts";

export interface StartActs { play(): void; retry(): void; menu(): void }
/** A line of what is to be done: a star for what is. */
export interface Ask { says: string; now: string; done: boolean }
type Button = [sign: Node, label: string, press: () => void];
export interface Ending { won: boolean; title: string; why: string; asks: Ask[]; score: number; was: number; record: boolean; acts: Button[] }

const button = (look: string, [sign, label, press]: Button) => h("button", { type: "button", class: look, onclick: press }, sign, h("span", {}, label));
const howTo = () => h("ul", { class: "how" }, ...REMPART.how.map(([sign, says, color]) => h("li", {}, h("i", { class: "badge", style: color ? { color } : {} }, glyph(sign)), h("span", {}, says))));
const asked = (list: readonly Ask[], lost: string) => h("ul", { class: "asks" }, ...list.map((a) => h("li", { class: a.done ? "sure" : lost }, glyph(a.done ? "check" : lost ? "close" : "star"), h("span", {}, a.says), h("b", {}, a.now))));

export class Start {
  private readonly busy = h("p", { class: "busy", hidden: true, attrs: { role: "status" } }, h("span", { class: "spin" }), h("span", {}));
  private readonly title: HTMLElement;
  private readonly quit = h("button", { type: "button", class: "sq quit", attrs: { "aria-label": "Quitter" }, onclick: () => this.act.menu() }, glyph("close"));
  private readonly brief = h("div", { class: "brief", hidden: true }, howTo());
  private readonly go = h("button", { type: "button", class: "main go", onclick: () => this.play() }, glyph("play"), h("span", {}, "C’est parti"));
  private readonly starting = h("div", { class: "ready", hidden: true }, this.brief, h("div", { class: "row" }, h("button", { type: "button", class: "sq", attrs: { "aria-label": "Comment jouer" }, onclick: () => (this.brief.hidden = !this.brief.hidden) }, glyph("help")), this.go));
  private readonly veil = h("div", { class: "over", hidden: true });

  constructor(private root: HTMLElement, arena: string, private act: StartActs) {
    this.title = h("div", { class: "title" }, h("b", {}, REMPART.name), h("small", {}, arena));
    root.append(this.title, this.quit, this.busy, this.starting, this.veil);
    this.begin();
  }
  /** The arena is being made. */
  begin(): void {
    this.root.classList.add("starts");
    this.title.hidden = this.quit.hidden = this.busy.hidden = false;
    this.starting.hidden = this.brief.hidden = this.veil.hidden = true;
    this.busy.lastElementChild!.textContent = "Construction…";
  }
  loading(share: number): void {
    this.busy.lastElementChild!.textContent = `Construction… ${Math.round(share * 100)} %`;
  }
  loaded(): void {
    this.busy.hidden = true, this.starting.hidden = false;
  }
  private play(): void {
    this.root.classList.remove("starts");
    this.title.hidden = this.quit.hidden = this.starting.hidden = this.busy.hidden = true;
    this.act.play();
  }
  private shows(card: HTMLElement): void {
    this.veil.replaceChildren(card), this.veil.hidden = false;
  }
  /** The pause, which is also the menu of the game. `again` asks twice: it wipes what is built here. */
  rest(asks: readonly Ask[], back: () => void, more: Button[], again: () => void): void {
    let sure = false;
    const anew = button("", [glyph("redo"), "Recommencer", () => sure ? again() : (sure = true, anew.lastElementChild!.textContent = "Tout effacer ?")]);
    this.shows(h("div", { class: "sheet", attrs: { role: "dialog", "aria-label": "Pause" } }, h("h1", {}, "Pause"), asked(asks, ""),
      h("div", { class: "acts fmenu" }, button("main", [glyph("play"), "Continuer", back]), ...more.map((b) => button("", b)), anew, button("", [glyph("house"), "Quitter", () => this.act.menu()])),
      h("details", {}, h("summary", {}, "Comment jouer"), howTo())));
  }
  ending(e: Ending): void {
    this.shows(h("div", { class: `final ${e.won ? "won" : "lost"}`, attrs: { role: "dialog", "aria-label": e.title } },
      h("h1", {}, e.title), h("p", {}, e.why), asked(e.asks, "lost"),
      h("div", { class: "sum" }, h("b", {}, points(e.score)), h("small", { class: e.record ? "new" : "" }, e.record ? e.was ? `Nouveau record ! Avant : ${points(e.was)}` : "Premier record !" : `Record : ${points(e.was)}`)),
      h("div", { class: "acts" }, ...e.acts.map((b, i) => button(i ? "" : "main", b)))));
  }
  shut(): void {
    this.veil.hidden = true;
  }
  failed(why: string): void {
    this.busy.hidden = this.starting.hidden = true;
    this.shows(h("div", { class: "sheet" }, h("h1", {}, "Rien n’est arrivé"), h("p", {}, `La ville n’a pas pu venir : ${why}`),
      h("div", { class: "acts" }, button("main", [glyph("redo"), "Réessayer", () => this.act.retry()]), button("", [glyph("house"), "Menu", () => this.act.menu()]))));
  }
}
