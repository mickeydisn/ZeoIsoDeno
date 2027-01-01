/// <reference lib="dom" />
/**
 * "Vue du ciel": the panels fade away, and the view stays as it is, at the same zoom, on who it was (the player, or
 * the mayor when he is followed). A light screen is left: the way out, the day, its speed, the people, the stocks
 * (closed at first) and the mayor's card. The world under it takes no click and no key; the panels come back as they
 * were.
 *
 * The mayor's card, at the foot, here and while he is followed with the panels there: his goal, which is never taken
 * away, and over it what he is at (or, a few seconds, what he just did).
 */
import type { MayorAction } from "@iso-engine/game/cityMayor/types.ts";
import { type MayorSays, mayorSays } from "@iso-engine/game/cityMayor/say.ts";
import { SMALL } from "@iso-engine/game/cityMayor/task.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { SceneCamera } from "@iso-engine/iso/camera.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { emit } from "../../../../../../libs/web/gameUi/events.ts";
import { picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { button } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { actionOf, FIXED_KEYS, liveKeys } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { listenPinch, listenWheel, zoomKey } from "../../play/hand/zoomInput.ts";
import { portrait } from "../town/mayorPictures.ts";

export interface Watched {
  client: { camera: SceneCamera; readonly window: Parameters<SceneCamera["pinch"]>[2] };
  game(): { state: GameState; rules: Rules } | null;
  act(a: MayorAction): void;
  /** Is the game being played (not the title)? */
  playing(): boolean;
  /** Is the camera on the mayor? */
  followed(): boolean;
  /** The player stops walking. */
  hold(): void;
  /** Is the mayor on a long way? (a step or two is not told) Where to, when it has a name. */
  goes(): boolean | string;
}

/** Milliseconds: between two looks at him, that a line stays at least, and that a task done is told. */
const LOOK = 200, STAY = 1300, DONE = 3500;

/** The last task done, as a text: the state is made anew each time. None for a gesture by hand, done every few seconds. */
function lastTold(s: GameState | undefined): string {
  const t = s?.mayor?.told?.at(-1);
  return t && !SMALL.has(t.do) ? JSON.stringify(t) : "";
}

/** The card: what he is at (a task done is told first; `seen`: the last one told), over his goal. */
export function lineOf(v: MayorSays, last: string, seen: string, goes: boolean | string = false): { action: string; aim: string; done: boolean; why?: string } {
  const done = !!last && last !== seen;
  return { action: done ? `C'est fait : ${v.told[0]}` : goes ? `Se déplace${typeof goes === "string" ? ` vers : ${goes}` : ""}` : v.action, aim: v.aim, done, ...(v.why && !done && !goes ? { why: v.why } : {}) };
}

export class Watch {
  /** At the foot: in the bottom bar of the screen while he is followed, here in "Vue du ciel". */
  private card = h("div", { class: "watch-card ui ui-box", hidden: true });
  readonly root = h("div", { class: "watch ui", hidden: true }, button({ text: "Quitter", icon: "close", key: "Échap", data: { do: "unwatch" }, press: () => this.set(false) }));
  private seen = "";
  /** What the action line and the goal say. */
  private said = "";
  private aim = "";
  private until = 0;

  constructor(private on: Watched) {
    listenWheel(this.root, on.client);
    listenPinch(this.root, on.client);
    for (const type of ["contextmenu", "pointerdown", "mousedown"]) this.root.addEventListener(type, (e) => e.stopPropagation());
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("keydown", (e) => this.key(e), { capture: true });
    setInterval(() => this.look(), LOOK);
  }

  get shown(): boolean {
    return !this.root.hidden;
  }

  set(on: boolean): void {
    if (on === this.shown || on && !this.on.playing()) return;
    if (on) this.on.hold();
    this.root.hidden = !on;
    document.body.classList.toggle("watching", on);
    emit("zeoiso-sky-shown", on);
    this.look();
  }

  /** No key reaches the hidden town, nor walks the player away. */
  private key(e: KeyboardEvent): void {
    if (!this.shown) return;
    e.stopImmediatePropagation();
    if (e.ctrlKey || e.metaKey) return;
    if (e.code === FIXED_KEYS.close || actionOf(liveKeys(), e) === "ciel" && !e.repeat) this.set(false);
    else if (!zoomKey(e, this.on.client)) return;
    e.preventDefault();
  }

  /** Where the card goes: with the bottom bar, that keeps it clear of the rest; above the sky view when it is up. */
  private place(): void {
    const home = this.shown ? this.root : document.querySelector(".hud-bottom") ?? this.root;
    if (this.card.parentElement !== home) home.append(this.card);
  }

  private look(): void {
    const game = this.on.game();
    if (this.shown && (!game || !this.on.playing())) return this.set(false);
    const wanted = !!game && this.on.playing() && (this.shown || this.on.followed()) && (game.state.mayor?.mode ?? "off") !== "off";
    if (!wanted) {
      this.card.hidden = true;
      return;
    }
    // shown anew: what was done before is not told again
    if (this.card.hidden) this.seen = lastTold(game.state), this.said = "", this.until = 0, this.card.hidden = false;
    this.place();
    const now = performance.now(), v = mayorSays(game.state, game.rules), last = lastTold(game.state), { action, aim, done, why = "" } = lineOf(v, last, this.seen, this.on.goes());
    const asks = !done && v.mode === "advice" && !!v.task && !v.doing && !v.orders.length;
    // the same task that goes on only changes its number; the goal is changed as soon as it changes
    const key = `${action.replace(/\d+/g, "")} ${why} ${asks}`, turn = key !== this.said && now >= this.until;
    if (!turn && aim === this.aim) {
      const b = this.card.querySelector(".watch-now");
      if (b && key === this.said && b.textContent !== action) b.textContent = action;
      return;
    }
    const shows = turn || !this.said ? { text: action, done, why } : { why: this.card.querySelector(".watch-why")?.textContent ?? why, text: this.card.querySelector(".watch-now")?.textContent ?? action, done: !!this.card.querySelector(".watch-now.done") };
    if (turn) {
      this.said = key, this.until = now + (done ? DONE : STAY);
      if (done) this.seen = last;
    }
    this.aim = aim;
    const face = portrait();
    this.card.replaceChildren(
      ...(face ? [picture(face)] : []),
      h("div", { class: "watch-line" },
        h("b", { class: `watch-now${shows.done ? " done" : ""}` }, shows.text),
        ...(shows.why ? [h("small", { class: "watch-why" }, shows.why)] : []),
        ...(aim ? [h("small", {}, "Objectif du maire"), h("b", { class: "watch-aim" }, aim)] : [])),
      ...(asks ? [button({ text: "Fais-le", kind: "go", mini: true, title: "Le maire fait ce conseil lui-même", data: { do: "do-it" }, press: () => this.on.act({ type: "mayor", doing: true }) })] : []),
    );
  }
}
