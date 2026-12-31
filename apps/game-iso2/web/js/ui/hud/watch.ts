/// <reference lib="dom" />
/**
 * Watching the mayor: every panel fades away, the camera stays on him and may zoom. Two things are left: the way out, and a
 * small card that says what he is at. The world under it takes no click and no key; the panels come back as they were.
 */
import type { MayorAction } from "@iso-engine/game/cityMayor/types.ts";
import { type MayorSays, mayorSays } from "@iso-engine/game/cityMayor/say.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { SceneCamera } from "@iso-engine/iso/camera.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { button } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { FIXED_KEYS } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { listenPinch, listenWheel, zoomKey } from "../../play/hand/zoomInput.ts";
import { portrait } from "../town/mayorPictures.ts";

export interface Watched {
  client: { camera: SceneCamera; readonly window: Parameters<SceneCamera["pinch"]>[2] };
  game(): { state: GameState; rules: Rules } | null;
  act(a: MayorAction): void;
  /** The camera goes to him, or comes back. False: he is not there to be followed. */
  follow(on: boolean): boolean;
  /** Is he walking? */
  goes(): boolean;
  /** Is he still followed? */
  followed(): boolean;
}

/** Milliseconds: between two looks at him, and that a line stays at least. */
const LOOK = 200, STAY = 1300;

/** The last task done, as a text: the state is made anew each time. */
const lastTold = (s: GameState | undefined): string => JSON.stringify(s?.mayor?.told?.at(-1) ?? "");

/** The next line of the card: a task done is said before the one after it. `seen`: the last one said as done. */
export function lineOf(v: MayorSays, last: string, seen: string, goes = false): { over: string; line: string; why: string; done: boolean } {
  if (last && last !== seen) return { over: "C'est fait", line: v.told[0], why: "", done: true };
  // with nothing more to do, he goes and looks at his work
  if (goes && !v.task && !v.orders.length && v.told.length) return { over: "Il va voir sur place", line: v.told[0], why: "", done: false };
  return { over: v.over, line: v.line, why: v.task ? v.next : "", done: false };
}

export class Watch {
  private card = h("div", { class: "watch-card ui-box" });
  readonly root = h("div", { class: "watch ui", hidden: true }, button({ text: "Quitter", icon: "close", key: "Échap", data: { do: "unwatch" }, press: () => this.set(false) }), this.card);
  private timer = 0;
  private zoom = 1;
  private seen = "";
  private said = "";
  private until = 0;

  constructor(private on: Watched) {
    listenWheel(this.root, on.client);
    listenPinch(this.root, on.client);
    for (const type of ["contextmenu", "pointerdown", "mousedown"]) this.root.addEventListener(type, (e) => e.stopPropagation());
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("keydown", (e) => this.key(e), { capture: true });
  }

  get shown(): boolean {
    return !this.root.hidden;
  }

  set(on: boolean): void {
    if (on === this.shown || on && !this.on.follow(true)) return;
    const { camera } = this.on.client;
    if (on) this.zoom = camera.goalZoom;
    else this.on.follow(false), camera.zoomTo(this.zoom);
    this.root.hidden = !on;
    document.body.classList.toggle("watching", on);
    clearInterval(this.timer);
    if (!on) return;
    this.seen = lastTold(this.on.game()?.state), this.said = "", this.until = 0;
    this.look();
    this.timer = setInterval(() => this.look(), LOOK);
  }

  /** No key reaches the hidden town, nor walks the player away. */
  private key(e: KeyboardEvent): void {
    if (!this.shown) return;
    e.stopImmediatePropagation();
    if (e.ctrlKey || e.metaKey) return;
    if (e.code === FIXED_KEYS.close) this.set(false);
    else if (!zoomKey(e, this.on.client)) return;
    e.preventDefault();
  }

  private look(): void {
    const game = this.on.game();
    if (!game || !this.on.followed()) return this.set(false);
    const now = performance.now(), v = mayorSays(game.state, game.rules), last = lastTold(game.state), { over, line, why, done } = lineOf(v, last, this.seen, this.on.goes());
    const asks = !done && v.mode === "advice" && !!v.task && !v.doing && !v.orders.length;
    // the same task that goes on only changes its number
    const key = `${over} ${line.replace(/\d+/g, "")} ${asks}`, same = key === this.said;
    if (!same && now < this.until) return;
    if (same) return void (this.card.querySelector("b")!.textContent !== line && (this.card.querySelector("b")!.textContent = line));
    this.said = key, this.until = now + STAY;
    if (done) this.seen = last;
    const face = portrait();
    this.card.replaceChildren(
      ...(face ? [picture(face)] : []),
      h("div", { class: `watch-line${done ? " done" : ""}` }, h("small", {}, over), h("b", {}, line), why ? h("small", {}, why) : null),
      ...(asks ? [button({ text: "Fais-le", kind: "go", mini: true, title: "Le maire fait ce conseil lui-même", data: { do: "do-it" }, press: () => this.on.act({ type: "mayor", doing: true }) })] : []),
    );
  }
}
