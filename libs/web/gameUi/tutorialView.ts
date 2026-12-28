/// <reference lib="dom" />
/**
 * The "to do" line, always on screen: a picture, one verb, a count and the key. A click takes the camera
 * there. Under it: why a thing is stopped, and a visitor when there is one. During the tutorial the
 * card also shows the longer text ("?" puts it away); an arrow shows the tree, the rock
 * or the building, and the squares to click are lit.
 */
import type { Clear } from "./play/clearSpot.ts";
import type { Store } from "./session.ts";
import { h } from "../dom.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { outingNow } from "@iso-engine/game/outings.ts";
import { visitNow, type Visit } from "@iso-engine/game/visits.ts";
import { lacking } from "@iso-engine/game/stock.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { iconUrl } from "../itemIcons.ts";
import { keyName } from "./settings.ts";
import type { Guide } from "./tutorial.ts";
import { type Todo, todoOf } from "./todo.ts";
import { nextLine, planetCard, type PlanetGoal, planetGoals } from "./travel/planetGoals.ts";

type Say = (code: string, vars?: Record<string, string | number>) => string;
/** What a planet says in the place of the line. */
export interface PlanetSaid {
  name: string;
  next: string | null;
  goals: PlanetGoal[];
}
type Spot = { x: number; y: number; width: number; height: number } | null;

export interface TodoHandlers {
  /** The camera goes to a building, or to the nearest source of an item. */
  go(target: { place?: number; item?: string; research?: string }): void;
  /** Yes to the visitor number `n`. */
  visit(n: number): void;
}

/** Where the page remembers that the tutorial was left or finished. */
export const TUTORIAL_KEY = "zeoiso-tuto";
const BRIDGE_KEY = "zeoiso-bridge";
/** The steps passed by the player, with the seed of their game. */
const SKIP_KEY = "zeoiso-tuto-skip";
const EDGE = 70;
/** The line is costly to find in a big town: kept this long (ms of real time) while nothing that shows moves. */
const TODO_EVERY = 500;
/** The arrow (px): half of its width, its height. */
const ARROW = { half: 29, high: 58 };

/** What a mark of the tutorial lights: in the bag of the 3D page, and the same button in the iso one (its pages and cards have other names).
 * A card may be in another tab of the iso "Bâtir": the tab that holds it (`data-holds`) is lit too. */
export function markSelector(mark: string): string {
  if (/^\[data-(start|id)=/.test(mark)) return mark;
  const build = /^\[data-(?:build|card)=(.+)\]$/.exec(mark)?.[1];
  return `.jeu-bag ${mark}, [class^="i2-"] ${mark.replace("data-tab=", "data-page=").replace("data-build=", "data-card=")}${build ? `, [class^="i2-"] [data-holds~=${build}]:not(.on)` : ""}`;
}

export class TutorialView {
  readonly root = h("div", { class: "jeu-tuto", hidden: true });
  /** A page whose cards may be anywhere says where the arrow can stand. */
  clear: Clear | null = null;
  readonly arrow = h("div", { class: "jeu-tuto-arrow", hidden: true }, h("i", {}));
  /** The light round the squares: a rule of style, so that it stays when a window draws its squares again. */
  private light = h("style", {});
  private key = "";
  /** Of the game shown. */
  private seed?: number;
  private walked = 0;
  private last: { x: number; y: number } | null = null;
  private now: (Todo & { guide?: Guide }) | null = null;
  private visitor: Visit | null = null;
  /** When the line was last found, and from what. */
  private found = { at: 0, from: "" };
  /** On a planet: its name, what to do and its goals, in the place of the line. */
  private planet: PlanetSaid | null = null;
  /** The visitor's own card, for a page that asked for it (`apart`). */
  private card: HTMLElement | null = null;
  private cardKey = "";
  /** The step whose text was put away with "?". */
  private folded = "";

  constructor(private rules: Rules, private say: Say, private store: Store, private on_: TodoHandlers = { go() {}, visit() {} }) {
    this.root.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      if (t.closest("[data-leave]")) return this.leave();
      if (t.closest("[data-skip]")) return this.skip();
      if (t.closest("[data-yes]")) return this.yes();
      if (t.closest("[data-more]")) {
        const id = (this.now as { guide?: Guide } | null)?.guide?.id ?? "";
        this.folded = this.folded === id ? "" : id;
        this.key = "";
        return;
      }
      if (t.closest("[data-todo]") && this.now) this.on_.go(this.now);
    });
    document.head.append(this.light);
  }

  yes(): void {
    if (this.visitor) this.on_.visit(this.visitor.n);
  }

  // ---------- for a screen that draws the cards itself (the iso one): what `update` found ----------

  /** The line of the moment; null on a planet. */
  get todo(): (Todo & { guide?: Guide }) | null {
    return this.now;
  }

  get offer(): Visit | null {
    return this.visitor;
  }

  get world(): PlanetSaid | null {
    return this.planet;
  }

  /** "Voir": the camera goes to what the line is about. */
  see(): void {
    if (this.now) this.on_.go(this.now);
  }

  /** The text of a step of the tutorial, the thing and the key named. */
  guideText(g: Guide): string {
    const [key = ""] = g.keys.filter((k) => k !== "click" && k !== "move").flatMap((k) => this.keyOf(k));
    const lacking = g.item ?? g.needs.find((n) => n.have < n.n)?.id;
    return this.say(g.text, { item: lacking ? nameOf(this.rules, lacking) : "", key });
  }

  /** The names of the keys of the line: a click is said by the text itself, only real keys are shown as keys. */
  keys(): string[] {
    const t = this.now, g = t?.guide;
    return (g ? g.keys : t?.key ? [t.key] : []).filter((k) => k !== "click").flatMap((k) => this.keyOf(k));
  }

  /** A page that shows the visitor in a card of its own: it places the element given, the line no longer says it. */
  apart(): HTMLElement {
    if (this.card) return this.card;
    const card = this.card = h("div", { class: "jeu-visit", hidden: true });
    card.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest("[data-yes]")) this.yes();
    });
    this.key = "";
    return card;
  }

  /** The card apart goes with the line when the page puts it away. */
  away(on: boolean): void {
    this.card?.classList.toggle("away", on);
  }

  /** The tutorial cards are still on (the line itself always is). */
  get on(): boolean {
    return this.store.getItem(TUTORIAL_KEY) === null;
  }

  /** The first steps are being shown: nothing else calls for the player (no outing, no visitor, no order). */
  get learning(): boolean {
    const id = (this.now as { guide?: Guide } | null)?.guide?.id;
    return this.on && !!id;
  }

  /** From the pause menu: shows it again, from where the game is. */
  restart(): void {
    this.store.removeItem(TUTORIAL_KEY);
    this.store.removeItem(SKIP_KEY);
    this.key = "";
  }

  private skipped(seed: number): string[] {
    const [of, ids = ""] = (this.store.getItem(SKIP_KEY) ?? "").split(":");
    return of === String(seed) ? ids.split(",") : [];
  }

  skip(): void {
    const id = (this.now as { guide?: Guide } | null)?.guide?.id;
    if (!id || this.seed === undefined) return;
    this.store.setItem(SKIP_KEY, `${this.seed}:${[...this.skipped(this.seed), id].join(",")}`);
    this.key = "";
  }

  /** The player drew a trail over water without the bridge (`seed`: of that game). */
  wantBridge(seed: number): void {
    this.store.setItem(BRIDGE_KEY, String(seed));
    this.key = "";
  }

  leave(): void {
    this.store.setItem(TUTORIAL_KEY, "1");
    this.key = "";
  }

  /** Once per frame. `spot`: where the thing to point at is on the screen, null when there is none. */
  update(s: GameState, tool: string | null, spot: (g: Guide) => Spot): void {
    if (s.planet) return this.goals(s);
    if (this.on && s.player) {
      if (this.last) this.walked += Math.min(1, Math.hypot(s.player.x - this.last.x, s.player.y - this.last.y));
      this.last = { ...s.player };
    }
    this.planet = null;
    this.seed = s.seed;
    const from = JSON.stringify([s.seed, s.age, tool, this.on, s.unlocks.length, s.placed.length, s.inventory, s.tools]);
    // `key` is emptied by whatever asks for a new line (card skipped, tutorial shown again...)
    const at = performance.now(), kept = this.key && from === this.found.from && at - this.found.at < TODO_EVERY ? this.now : null;
    if (!kept) this.found = { at, from };
    const t = kept ?? todoOf(s, this.rules, this.say, this.walked, tool, this.on, this.store.getItem(BRIDGE_KEY) === String(s.seed), this.skipped(s.seed));
    // past the last step: the tutorial is over, the line stays
    if (this.on && !t.guide) this.store.setItem(TUTORIAL_KEY, "1");
    this.now = t;
    // one offer at a time: the visitor waits while an outing is being played
    this.visitor = this.learning || outingNow(s, this.rules)?.done ? null : visitNow(s);
    const visit = this.visitor && [this.visitor.n, Math.ceil(this.visitor.left / 30)];
    if (this.card) this.drawCard(s, visit);
    const key = JSON.stringify([t, this.card ? null : visit, this.folded]);
    if (key !== this.key) {
      this.key = key;
      this.draw(t);
    }
    const p = t.item || t.place !== undefined ? spot(t as unknown as Guide) : null;
    this.arrow.hidden = !p;
    if (p) {
      const { half, high } = ARROW, free = this.clear?.({ x: p.x - half, y: p.y - high, w: 2 * half, h: high });
      const x = free ? free.x + half : Math.max(EDGE, Math.min(p.width - EDGE, p.x)), y = free ? free.y + high : Math.max(EDGE, Math.min(p.height - EDGE - 60, p.y)), far = x !== p.x || y !== p.y;
      this.arrow.classList.toggle("far", far);
      // over the thing it points down; at the edge it points toward it
      // off the cards it turns round its own middle: it stays in its box
      if (free) this.arrow.style.transformOrigin = `0 ${-high / 2}px`;
      this.arrow.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) rotate(${far ? Math.atan2(p.y - (free ? y - high / 2 : y), p.x - x) - Math.PI / 2 : 0}rad)`;
    }
  }

  /** On a planet: its goals in the place of the line; drawn again only when one moves. */
  private goals(s: GameState): void {
    const next = nextLine(s, this.rules), goals = planetGoals(s, this.rules);
    const key = JSON.stringify([s.planet, next, goals]);
    this.now = null;
    this.planet = { name: this.rules.planets?.find((p) => p.id === s.planet)?.name ?? "Ce monde", next, goals };
    this.arrow.hidden = true;
    this.root.hidden = false;
    // nobody visits on a planet
    this.visitor = null;
    if (this.card) this.drawCard(s, null);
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
    const keys = this.keys();
    const folded = !!g && this.folded === g.id;
    const full = g ? this.guideText(g) : "";
    this.root.hidden = false;
    const see = t.place !== undefined || t.item || t.research;
    this.root.replaceChildren(
      h("div", { class: "head", dataset: { todo: "1" }, title: "Voir" }, t.icon ? this.picture(t.icon) : null, h("b", {}, `À faire : ${t.line}`), h("span", {}, count), see ? h("button", { type: "button", class: "see", dataset: { todo: "1" } }, "Voir") : null),
      ...(g && !folded ? [h("p", {}, full)] : []),
      ...(g?.hold ? [h("div", { class: "hold" }, h("i", { class: "mouse" }), this.say("tuto_hold"))] : []),
      ...(g?.done !== undefined ? [h("div", { class: "progress" }, h("i", { style: { width: `${g.done}%` } }))] : []),
      ...(g && g.needs.length > 1 ? [h("div", { class: "needs" }, ...g!.needs.map((n) => h("span", { class: n.have >= n.n ? "ok" : "no" }, this.picture(n.id), `${Math.min(n.have, n.n)} / ${n.n}`)))] : []),
      ...(keys.length || g ? [h("div", { class: "foot" }, h("span", {}, ...keys.map((k) => h("kbd", {}, k))), g ? h("button", { type: "button", dataset: { more: "1" } }, "?") : null, g ? h("button", { type: "button", dataset: { leave: "1" } }, this.say("tuto_leave")) : null)] : []),
      ...(g?.skippable ? [h("button", { type: "button", class: "skip", dataset: { skip: "1" } }, "Passer cette étape")] : []),
      ...(this.visitor && !this.card ? [this.visitRow(this.visitor)] : []),
    );
    this.light.textContent = t.marks.length ? `${t.marks.map(markSelector).join(", ")} { outline: 3px solid #ffd36b; outline-offset: -1px; z-index: 2; animation: tuto-mark .9s ease-in-out infinite alternate; }` : "";
  }

  private who(v: Visit): string {
    return v.kind === "wish" ? "Un habitant voudrait" : v.kind === "trade" ? "Un marchand propose" : "Un voyageur offre";
  }

  /** The card apart: drawn again when the visitor, its half minute or what is missing changes. */
  private drawCard(s: GameState, visit: number[] | null): void {
    const card = this.card!, v = this.visitor;
    // what the engine would refuse to pay
    const short = v?.give ? lacking({ s, rules: this.rules, events: [] }, [v.give]) : null;
    const key = JSON.stringify([visit, short?.have]);
    if (key === this.cardKey) return;
    this.cardKey = key;
    card.hidden = !v;
    if (!v) return card.replaceChildren();
    const side = (label: string, st: { id: string; n: number }) =>
      h("div", { class: "side" }, h("small", {}, label), this.picture(st.id), h("b", {}, `${st.n}`), h("span", {}, nameOf(this.rules, st.id)));
    card.replaceChildren(
      h("div", { class: "top" }, h("small", {}, this.who(v)), h("span", {}, `${Math.ceil(v.left / 60)} min`)),
      h("div", { class: v.give ? "deal" : "deal one" }, ...(v.give ? [side("Tu donnes", v.give), h("em", {}, "→")] : []), side("Tu reçois", v.get)),
      ...(short ? [h("p", {}, `Tu en as ${short.have} / ${short.need}`)] : []),
      h("button", { type: "button", class: "i2-btn small primary", disabled: !!short, dataset: { yes: "1" } }, v.give ? "Donner" : "Merci !"),
    );
  }

  /** The visitor: who, what for what (pictures), and yes. Saying nothing is fine. */
  private visitRow(v: Visit) {
    const who = this.who(v);
    const stack = (st: { id: string; n: number }) => h("span", { title: nameOf(this.rules, st.id) }, `${st.n}`, this.picture(st.id));
    return h("div", { class: "visit" }, h("small", {}, `${who} (${Math.ceil(v.left / 60)} min, au choix)`),
      h("div", {}, v.give ? stack(v.give) : null, v.give ? "→" : null, stack(v.get), h("button", { type: "button", dataset: { yes: "1" } }, v.give ? "Donner" : "Merci !")));
  }
}
