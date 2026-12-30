/// <reference lib="dom" />
/**
 * What there is to do now: the line, the step of the tutorial, the visitor, the goals of a planet. The interface draws
 * them (`todo`, `offer`, `world`); this view keeps how far the tutorial went, shows the arrow over the tree, the rock or
 * the building, and lights the squares to click.
 */
import type { Clear } from "../play/world/clearSpot.ts";
import { turns } from "../play/screen/turns.ts";
import type { Store } from "../games/session.ts";
import { h } from "../../dom.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { outingNow } from "@iso-engine/game/towns/outings.ts";
import { visitNow, type Visit } from "@iso-engine/game/towns/visits.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { keyName } from "../games/settings.ts";
import type { Guide } from "./tutorial.ts";
import { type Todo, todoOf } from "./todo.ts";
import { nextLine, type PlanetGoal, planetGoals } from "../travel/planetGoals.ts";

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

/** What a mark of the tutorial lights: a page of the bag, a card, or the family of "Bâtir" that holds it (`data-holds`). */
export function markSelector(mark: string): string {
  if (/^\[data-(start|id)=/.test(mark)) return mark;
  const build = /^\[data-(?:build|card)=(.+)\]$/.exec(mark)?.[1];
  return `.hud ${mark.replace("data-tab=", "data-page=").replace("data-build=", "data-card=")}${build ? `, .hud [data-holds~=${build}]:not(.on)` : ""}`;
}

export class TutorialView {
  /** Nothing to show: no game yet, or a free one. */
  hidden = true;
  /** A page whose cards may be anywhere says where the arrow can stand. */
  clear: Clear | null = null;
  readonly arrow = h("div", { class: "tuto-arrow", hidden: true }, h("i", {}));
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
  constructor(private rules: Rules, private say: Say, private store: Store, private on_: TodoHandlers = { go() {}, visit() {} }) {
    document.head.append(this.light);
  }

  yes(): void {
    if (this.visitor) this.on_.visit(this.visitor.n);
  }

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
    const at = performance.now(), kept = this.key && from === this.found.from && (at - this.found.at < TODO_EVERY || !turns.may("todo")) ? this.now : null;
    if (!kept) this.found = { at, from };
    const t = kept ?? todoOf(s, this.rules, this.say, this.walked, tool, this.on, this.store.getItem(BRIDGE_KEY) === String(s.seed), this.skipped(s.seed));
    // past the last step: the tutorial is over, the line stays
    if (this.on && !t.guide) this.store.setItem(TUTORIAL_KEY, "1");
    this.now = t;
    // one offer at a time: the visitor waits while an outing is being played
    this.visitor = this.learning || outingNow(s, this.rules)?.done ? null : visitNow(s);
    this.hidden = false;
    const key = JSON.stringify(t);
    if (key !== this.key) this.key = key, this.mark(t.marks);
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

  /** On a planet: its goals in the place of the line. */
  private goals(s: GameState): void {
    const next = nextLine(s, this.rules), goals = planetGoals(s, this.rules);
    this.now = null;
    this.planet = { name: this.rules.planets?.find((p) => p.id === s.planet)?.name ?? "Ce monde", next, goals };
    this.arrow.hidden = true;
    this.hidden = false;
    // nobody visits on a planet
    this.visitor = null;
    this.key = "";
    this.mark([]);
  }

  private keyOf(id: string): string[] {
    if (id === "move") return ["avancer", "gauche", "reculer", "droite"].map(keyName);
    return id === "click" ? [this.say("tuto_click")] : [keyName(id)];
  }

  private mark(marks: string[]): void {
    const css = marks.length ? `${marks.map(markSelector).join(", ")} { outline: 2px solid var(--gold); outline-offset: 1px; z-index: 2; animation: tuto-mark .9s ease-in-out infinite alternate; }` : "";
    if (this.light.textContent !== css) this.light.textContent = css;
  }
}
