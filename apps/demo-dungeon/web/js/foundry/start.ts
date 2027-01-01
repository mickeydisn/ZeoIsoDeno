/// <reference lib="dom" />
/**
 * Before « La Fonderie » is played: the very pieces of the other games (horde/hud.ts): the name, « Construction… », then
 * « C’est parti » and how to play; or why nothing came. The class `starts` hides the game's own controls until then.
 */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph } from "../ending.ts";
import { FOUNDRY } from "./about.ts";

export interface StartActs {
  play(): void;
  retry(): void;
  menu(): void;
}

export class Start {
  private readonly busy = h("p", { class: "busy", hidden: true, attrs: { role: "status" } }, h("span", { class: "spin" }), h("span", {}));
  private readonly title: HTMLElement;
  private readonly quit = h("button", { type: "button", class: "sq quit", attrs: { "aria-label": "Quitter" }, onclick: () => this.act.menu() }, glyph("close"));
  private readonly brief = h("div", { class: "brief", hidden: true }, h("ul", { class: "how" }, ...FOUNDRY.how.map(([sign, says, color]) => h("li", {}, h("i", { class: "badge", style: color ? { color } : {} }, glyph(sign)), h("span", {}, says)))));
  private readonly go = h("button", { type: "button", class: "main go", onclick: () => this.play() }, glyph("play"), h("span", {}, "C’est parti"));
  private readonly starting = h("div", { class: "ready", hidden: true }, this.brief, h("div", { class: "row" }, h("button", { type: "button", class: "sq", attrs: { "aria-label": "Comment jouer" }, onclick: () => (this.brief.hidden = !this.brief.hidden) }, glyph("help")), this.go));
  private readonly veil = h("div", { class: "over", hidden: true });

  constructor(private root: HTMLElement, arena: string, private act: StartActs) {
    this.title = h("div", { class: "title" }, h("b", {}, FOUNDRY.name), h("small", {}, arena));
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
  /** The pause, which is also the menu of the game: `more` are the buttons that change how it is seen or run. */
  rest(says: string, back: () => void, more: [Node, string, () => void][] = []): void {
    this.veil.replaceChildren(h("div", { class: "sheet", attrs: { role: "dialog", "aria-label": "Pause" } }, h("h1", {}, "Pause"), h("p", {}, says),
      h("div", { class: "acts fmenu" }, h("button", { type: "button", class: "main", onclick: back }, glyph("play"), "Continuer"), ...more.map(([sign, word, press]) => h("button", { type: "button", onclick: press }, sign, word)), h("button", { type: "button", onclick: () => this.act.menu() }, glyph("house"), "Quitter"))));
    this.veil.hidden = false;
  }
  /** The map is done: its score; one stays to make it better, or leaves. */
  finished(score: number, best: number, says: string, back: () => void): void {
    this.veil.replaceChildren(h("div", { class: "sheet", attrs: { role: "dialog", "aria-label": "Carte terminée" } }, h("h1", {}, "Carte terminée !"), h("b", { class: "fscore" }, String(score)), h("p", {}, says),
      h("p", {}, score >= best ? "Nouveau record. Améliore tes voies pour monter encore." : `Record : ${best}`),
      h("div", { class: "acts" }, h("button", { type: "button", class: "main", onclick: back }, glyph("redo"), "Améliorer"), h("button", { type: "button", onclick: () => this.act.menu() }, glyph("house"), "Quitter"))));
    this.veil.hidden = false;
  }
  /** A sector of « La Grande Carte » is served: its stars; one stays for more, or goes back to the map. */
  served(stars: number, says: string, back: () => void): void {
    this.veil.replaceChildren(h("div", { class: "sheet", attrs: { role: "dialog", "aria-label": "Secteur servi" } }, h("h1", {}, "Secteur servi !"), h("b", { class: "fscore" }, "★".repeat(stars) + "☆".repeat(3 - stars)), h("p", {}, says),
      h("p", {}, stars < 3 ? "Plus de pep : plus d’étoiles." : "Tout est au mieux."),
      h("div", { class: "acts" }, h("button", { type: "button", class: "main", onclick: () => this.act.menu() }, glyph("house"), "Retour à la carte"), h("button", { type: "button", onclick: back }, glyph("redo"), "Améliorer"))));
    this.veil.hidden = false;
  }
  shut(): void {
    this.veil.hidden = true;
  }
  failed(why: string): void {
    this.busy.hidden = this.starting.hidden = true;
    this.veil.replaceChildren(h("div", { class: "sheet" }, h("h1", {}, "Rien n’est arrivé"), h("p", {}, `Les bâtiments n’ont pas pu venir : ${why}`),
      h("div", { class: "acts" }, h("button", { type: "button", class: "main", onclick: () => this.act.retry() }, glyph("redo"), "Réessayer"), h("button", { type: "button", onclick: () => this.act.menu() }, glyph("house"), "Menu"))));
    this.veil.hidden = false;
  }
}
