/// <reference lib="dom" />
/**
 * The tutorial on the screen: one card with one thing to do, an arrow on the tree, the rock or the building it is
 * about (at the edge of the screen when it is far), and a light round the squares to click. It can be left at any
 * time, and started again from the pause menu.
 */
import { h } from "../../../../libs/web/dom.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { iconUrl } from "./icons.ts";
import { keyLabel, loadSettings } from "./settings.ts";
import { type Guide, guide } from "./tutorial.ts";

type Say = (code: string, vars?: Record<string, string | number>) => string;

/** Where the page remembers that the tutorial was left or finished. */
export const TUTORIAL_KEY = "zeoiso-tuto";
/** The letters of a French keyboard, when the browser does not tell those of the real one. */
const AZERTY = new Map([["KeyW", "Z"], ["KeyA", "Q"], ["KeyQ", "A"]]);
const EDGE = 70;

export class TutorialView {
  readonly root = h("div", { class: "jeu-tuto", hidden: true });
  readonly arrow = h("div", { class: "jeu-tuto-arrow", hidden: true }, h("i", {}));
  /** The light round the squares: a rule of style, so that it stays when a window draws its squares again. */
  private light = h("style", {});
  private layout: { get(code: string): string | undefined } = AZERTY;
  private key = "";
  private walked = 0;
  private last: { x: number; y: number } | null = null;
  private ending = false;

  constructor(private rules: Rules, private say: Say, private store: Storage) {
    this.root.addEventListener("click", (e) => (e.target as HTMLElement).closest("[data-leave]") && this.leave());
    const board = (navigator as unknown as { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard;
    board?.getLayoutMap().then((m) => (this.layout = m), () => {});
    document.head.append(this.light);
  }

  get on(): boolean {
    return this.store.getItem(TUTORIAL_KEY) === null;
  }

  /** From the pause menu: shows it again, from where the game is. */
  restart(): void {
    this.store.removeItem(TUTORIAL_KEY);
    this.ending = false;
    this.key = "";
  }

  leave(): void {
    this.store.setItem(TUTORIAL_KEY, "1");
    this.hide();
  }

  private hide(): void {
    this.root.hidden = this.arrow.hidden = true;
    this.light.textContent = "";
    this.key = "";
  }

  /** Once per frame. `spot`: where the thing to point at is on the screen, null when there is none. */
  update(s: GameState, tool: string | null, spot: (g: Guide) => { x: number; y: number; width: number; height: number } | null): void {
    if (!this.on) return void (this.root.hidden || this.hide());
    if (s.player) {
      if (this.last) this.walked += Math.min(1, Math.hypot(s.player.x - this.last.x, s.player.y - this.last.y));
      this.last = { ...s.player };
    }
    const g = guide(s, this.rules, this.walked, tool);
    if (!g) {
      // the camp works alone: one last card; a game already past all this shows nothing
      if (!this.key && !this.ending) return this.leave();
      if (!this.ending) this.end();
      return;
    }
    const key = JSON.stringify(g);
    if (key !== this.key) {
      this.key = key;
      this.draw(g);
    }
    const p = spot(g);
    this.arrow.hidden = !p;
    if (p) {
      const x = Math.max(EDGE, Math.min(p.width - EDGE, p.x)), y = Math.max(EDGE, Math.min(p.height - EDGE - 60, p.y)), far = x !== p.x || y !== p.y;
      this.arrow.classList.toggle("far", far);
      // over the thing it points down; at the edge it points toward it
      this.arrow.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) rotate(${far ? Math.atan2(p.y - y, p.x - x) - Math.PI / 2 : 0}rad)`;
    }
  }

  private keyOf(id: string): string[] {
    const { keys } = loadSettings(this.store).settings, of = (a: string) => keyLabel(keys[a], this.layout);
    if (id === "move") return ["avancer", "gauche", "reculer", "droite"].map(of);
    return id === "click" ? [this.say("tuto_click")] : [of(id)];
  }

  private draw(g: Guide): void {
    const item = g.item ? nameOf(this.rules, g.item) : "", [key = ""] = g.keys.filter((k) => k !== "click" && k !== "move").flatMap((k) => this.keyOf(k));
    this.root.hidden = false;
    this.root.replaceChildren(
      h("div", { class: "head" }, h("b", {}, this.say(g.title)), h("span", {}, `${g.at} / ${g.of}`)),
      h("p", {}, this.say(g.text, { item, key })),
      ...(g.needs.length ? [h("div", { class: "needs" }, ...g.needs.map((n) => h("span", { class: n.have >= n.n ? "ok" : "no" }, h("i", { style: { "background-image": `url(${iconUrl(n.id)})` } }), `${Math.min(n.have, n.n)} / ${n.n}`)))] : []),
      h("div", { class: "foot" }, h("span", {}, ...g.keys.flatMap((k) => this.keyOf(k)).map((k) => h("kbd", {}, k))), h("button", { type: "button", dataset: { leave: "1" } }, this.say("tuto_leave"))),
    );
    this.light.textContent = g.marks.length ? `${g.marks.map((m) => `.jeu-bag ${m}`).join(", ")} { outline: 3px solid #ffd36b; outline-offset: -1px; z-index: 2; animation: tuto-mark .9s ease-in-out infinite alternate; }` : "";
  }

  private end(): void {
    this.ending = true;
    this.arrow.hidden = true;
    this.light.textContent = "";
    this.root.replaceChildren(h("div", { class: "head" }, h("b", {}, this.say("tuto_end"))), h("p", {}, this.say("tuto_end_do")), h("div", { class: "foot" }, h("span", {}), h("button", { type: "button", dataset: { leave: "1" } }, this.say("tuto_ok"))));
  }
}
