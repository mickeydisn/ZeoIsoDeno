/// <reference lib="dom" />
/**
 * The "to do" line, always on screen: a picture, one verb, a count and the key. A click takes the camera
 * there. Under it: why a thing is stopped, and a visitor when there is one. During the tutorial the
 * card also shows the longer text (the first steps) or a "?" for it; an arrow shows the tree, the rock
 * or the building, and the squares to click are lit.
 */
import { h } from "../dom.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { visitNow, type Visit } from "@iso-engine/game/visits.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { iconUrl } from "./icons.ts";
import { keyName } from "./settings.ts";
import { type Guide, STEPS } from "./tutorial.ts";
import { type Todo, todoOf } from "./todo.ts";
import { planetCard, planetGoals } from "./travel/planetGoals.ts";

type Say = (code: string, vars?: Record<string, string | number>) => string;
type Spot = { x: number; y: number; width: number; height: number } | null;

export interface TodoHandlers {
  /** The camera goes to a building, or to the nearest source of an item. */
  go(target: { place?: number; item?: string }): void;
  /** Yes to the visitor number `n`. */
  visit(n: number): void;
}

/** Where the page remembers that the tutorial was left or finished. */
export const TUTORIAL_KEY = "zeoiso-tuto";
const EDGE = 70;
/** The first steps show their text at once; later ones behind "?". */
const OPEN_STEPS = 6;

export class TutorialView {
  readonly root = h("div", { class: "jeu-tuto", hidden: true });
  readonly arrow = h("div", { class: "jeu-tuto-arrow", hidden: true }, h("i", {}));
  /** The light round the squares: a rule of style, so that it stays when a window draws its squares again. */
  private light = h("style", {});
  private key = "";
  private walked = 0;
  private last: { x: number; y: number } | null = null;
  private now: Todo | null = null;
  private visitor: Visit | null = null;
  /** The text asked for with "?" (or put away), for this step. */
  private detail: { id: string; open: boolean } | null = null;

  constructor(private rules: Rules, private say: Say, private store: Storage, private on_: TodoHandlers = { go() {}, visit() {} }) {
    this.root.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      if (t.closest("[data-leave]")) return this.leave();
      if (t.closest("[data-yes]")) return this.visitor && this.on_.visit(this.visitor.n);
      if (t.closest("[data-more]")) {
        const id = (this.now as { guide?: Guide } | null)?.guide?.id ?? "";
        this.detail = { id, open: !this.open(id) };
        this.key = "";
        return;
      }
      if (t.closest("[data-stuck]")) return this.now?.stuck && this.on_.go({ place: this.now.stuck.place });
      if (t.closest("[data-todo]") && this.now) this.on_.go(this.now);
    });
    document.head.append(this.light);
  }

  /** The tutorial cards are still on (the line itself always is). */
  get on(): boolean {
    return this.store.getItem(TUTORIAL_KEY) === null;
  }

  /** From the pause menu: shows it again, from where the game is. */
  restart(): void {
    this.store.removeItem(TUTORIAL_KEY);
    this.key = "";
  }

  leave(): void {
    this.store.setItem(TUTORIAL_KEY, "1");
    this.key = "";
  }

  private open(id: string): boolean {
    if (this.detail?.id === id) return this.detail.open;
    return STEPS.findIndex((s) => s.id === id) < OPEN_STEPS;
  }

  /** Once per frame. `spot`: where the thing to point at is on the screen, null when there is none. */
  update(s: GameState, tool: string | null, spot: (g: Guide) => Spot): void {
    if (s.planet) return this.goals(s);
    if (this.on && s.player) {
      if (this.last) this.walked += Math.min(1, Math.hypot(s.player.x - this.last.x, s.player.y - this.last.y));
      this.last = { ...s.player };
    }
    const t = todoOf(s, this.rules, this.say, this.walked, tool, this.on);
    // past the last step: the tutorial is over, the line stays
    if (this.on && !t.guide) this.store.setItem(TUTORIAL_KEY, "1");
    this.now = t;
    this.visitor = visitNow(s);
    const key = JSON.stringify([t, this.visitor && [this.visitor.n, Math.ceil(this.visitor.left / 30)], this.detail]);
    if (key !== this.key) {
      this.key = key;
      this.draw(t);
    }
    const p = t.item || t.place !== undefined ? spot(t as unknown as Guide) : null;
    this.arrow.hidden = !p;
    if (p) {
      const x = Math.max(EDGE, Math.min(p.width - EDGE, p.x)), y = Math.max(EDGE, Math.min(p.height - EDGE - 60, p.y)), far = x !== p.x || y !== p.y;
      this.arrow.classList.toggle("far", far);
      // over the thing it points down; at the edge it points toward it
      this.arrow.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) rotate(${far ? Math.atan2(p.y - y, p.x - x) - Math.PI / 2 : 0}rad)`;
    }
  }

  /** On a planet: its goals in the place of the line; drawn again only when one moves. */
  private goals(s: GameState): void {
    const key = JSON.stringify([s.planet, planetGoals(s, this.rules)]);
    this.arrow.hidden = true;
    this.root.hidden = false;
    if (key === this.key) return;
    this.key = key;
    this.light.textContent = "";
    this.root.replaceChildren(...planetCard(s, this.rules));
  }

  private keyOf(id: string): string[] {
    if (id === "move") return ["avancer", "gauche", "reculer", "droite"].map(keyName);
    return id === "click" ? [this.say("tuto_click")] : [keyName(id)];
  }

  private picture(item: string) {
    return h("i", { style: { "background-image": `url(${iconUrl(item)})` } });
  }

  private draw(t: Todo & { guide?: Guide }): void {
    const g = t.guide, count = t.need ? ` ${Math.min(t.have ?? 0, t.need)}/${t.need}` : "";
    const keys = g ? g.keys : t.key ? [t.key] : [];
    const detail = g && this.open(g.id);
    const [key = ""] = keys.filter((k) => k !== "click" && k !== "move").flatMap((k) => this.keyOf(k));
    this.root.hidden = false;
    this.root.replaceChildren(
      h("div", { class: "head", dataset: { todo: "1" }, title: "Voir" }, t.icon ? this.picture(t.icon) : null, h("b", {}, g ? t.line : `À faire : ${t.line}`), h("span", {}, count)),
      ...(g ? [h("p", { hidden: !detail }, this.say(g.text, { item: g.item ? nameOf(this.rules, g.item) : "", key }))] : []),
      ...(detail && g!.needs.length > 1 ? [h("div", { class: "needs" }, ...g!.needs.map((n) => h("span", { class: n.have >= n.n ? "ok" : "no" }, this.picture(n.id), `${Math.min(n.have, n.n)} / ${n.n}`)))] : []),
      ...(keys.length || g ? [h("div", { class: "foot" }, h("span", {}, ...keys.flatMap((k) => this.keyOf(k)).map((k) => h("kbd", {}, k))), g ? h("button", { type: "button", dataset: { more: "1" } }, "?") : null, g ? h("button", { type: "button", dataset: { leave: "1" } }, this.say("tuto_leave")) : null)] : []),
      ...(t.stuck ? [h("button", { type: "button", class: "stuck", dataset: { stuck: "1" } }, `⚠ ${t.stuck.text}`)] : []),
      ...(this.visitor ? [this.visitRow(this.visitor)] : []),
    );
    this.light.textContent = t.marks.length ? `${t.marks.map((m) => `.jeu-bag ${m}`).join(", ")} { outline: 3px solid #ffd36b; outline-offset: -1px; z-index: 2; animation: tuto-mark .9s ease-in-out infinite alternate; }` : "";
  }

  /** The visitor: who, what for what (pictures), and yes. Saying nothing is fine. */
  private visitRow(v: Visit) {
    const who = v.kind === "wish" ? "Un habitant voudrait" : v.kind === "trade" ? "Un marchand propose" : "Un voyageur offre";
    const stack = (st: { id: string; n: number }) => h("span", { title: nameOf(this.rules, st.id) }, `${st.n}`, this.picture(st.id));
    return h("div", { class: "visit" }, h("small", {}, `${who} (${Math.ceil(v.left / 60)} min, au choix)`),
      h("div", {}, v.give ? stack(v.give) : null, v.give ? "→" : null, stack(v.get), h("button", { type: "button", dataset: { yes: "1" } }, v.give ? "Donner" : "Merci !")));
  }
}
