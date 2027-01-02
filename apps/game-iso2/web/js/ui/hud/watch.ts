/// <reference lib="dom" />
/**
 * "Vue du ciel": the panels fade away, and the camera is free: the arrows (or the keys that walk) and a drag move it,
 * the wheel zooms at the mouse. It stays on the mayor while he is followed. A light screen is left: the way out, the
 * camera on him when he works alone, his journal under it, the day, its speed, the people and the stocks (closed at
 * first). The world under it takes no click and no key; the way out goes back to the player, at the zoom he had, and
 * the panels come back as they were.
 */
import type { SceneCamera } from "@iso-engine/iso/camera.ts";
import type { MayorMode } from "@iso-engine/game/cityMayor/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { emit } from "../../../../../../libs/web/gameUi/events.ts";
import { button } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { actionOf, FIXED_KEYS, liveKeys } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { walkCode } from "../../../../../../libs/web/gameUi/play/input/walkKeys.ts";
import { followButton, isFollowing } from "../town/mayorTask.ts";
import { listenPinch, listenWheel, zoomKey } from "../../play/hand/zoomInput.ts";

export interface Watched {
  client: { camera: SceneCamera; readonly window: Parameters<SceneCamera["pinch"]>[2] };
  /** Is the game being played (not the title)? */
  playing(): boolean;
  /** The player stops walking. */
  hold(): void;
  /** The camera is moved by `step` at each picture, unless it follows the mayor; null: no more. */
  roam(step: ((dt: number) => void) | null): void;
  /** The camera goes back to the player. */
  home(): void;
  mayor(): MayorMode;
}

/** Px of the screen the view goes by in a second, and how much faster with the key that runs. */
const PAN = 900, FAST = 2.2;

/** Which way these keys move the view: to the right of the screen, and down. */
export function panOf(keys: ReadonlySet<string>): { x: number; y: number } {
  const on = (...codes: string[]) => +codes.some((c) => keys.has(c));
  const x = on("KeyD", "ArrowRight") - on("KeyA", "ArrowLeft"), y = on("KeyS", "ArrowDown") - on("KeyW", "ArrowUp");
  const by = (on("ShiftLeft") ? FAST : 1) / (Math.hypot(x, y) || 1);
  return { x: x * by, y: y * by };
}

/** Milliseconds between two looks: is it still a game, is the journal there. */
const LOOK = 200;

export class Watch {
  /** At the left, as the column it stands for: the way out, and under it the journal, borrowed from the column. */
  private follow = h("div", { class: "sky ui", hidden: true });
  private column = h("div", { class: "watch-left" },
    h("div", { class: "sky ui" }, button({ text: "Quitter", icon: "close", key: "Échap", wide: true, data: { do: "unwatch" }, press: () => this.set(false) })), this.follow);
  readonly root = h("div", { class: "watch ui", hidden: true }, this.column);
  /** Where the journal was taken from, to put it back. */
  private taken: { block: Element; from: Element; before: Element | null } | null = null;

  /** The keys held, the zoom before, the pointer that pulls the land, and what the button of the mayor shows. */
  private keys = new Set<string>();
  private zoom = 1;
  private pulled: { id: number; x: number; y: number } | null = null;
  private offered = "";

  constructor(private on: Watched) {
    this.listenDrag();
    listenWheel(this.root, on.client);
    listenPinch(this.root, on.client);
    for (const type of ["contextmenu", "pointerdown", "mousedown"]) this.root.addEventListener(type, (e) => e.stopPropagation());
    // the journal scrolls: the wheel over it zooms nothing
    this.column.addEventListener("wheel", (e) => e.stopPropagation());
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("keydown", (e) => this.key(e), { capture: true });
    window.addEventListener("keyup", (e) => this.keys.delete(walkCode(e) ?? ""));
    window.addEventListener("blur", () => this.keys.clear());
    setInterval(() => this.look(), LOOK);
  }

  get shown(): boolean {
    return !this.root.hidden;
  }

  set(on: boolean): void {
    if (on === this.shown || on && !this.on.playing()) return;
    const { camera } = this.on.client;
    if (on) this.on.hold(), this.zoom = camera.goalZoom;
    this.keys.clear(), this.pulled = null;
    this.on.roam(on ? (dt) => this.move(dt) : null);
    // (the launch and the title have the camera for themselves)
    if (!on && this.on.playing()) this.on.home(), camera.zoomTo(this.zoom);
    this.root.hidden = !on;
    document.body.classList.toggle("watching", on);
    emit("zeoiso-sky-shown", on);
    if (on) this.look();
    else this.giveBack();
  }

  private move(dt: number): void {
    const { x, y } = panOf(this.keys);
    if (x || y) this.on.client.camera.drag(-x * PAN * dt, -y * PAN * dt);
  }

  /** The land is pulled by the mouse, or by one finger. */
  private listenDrag(): void {
    const { root } = this, down = new Set<number>();
    root.addEventListener("pointerdown", (e) => {
      if (e.target !== root) return;
      down.add(e.pointerId), root.setPointerCapture(e.pointerId);
      this.pulled = down.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
    });
    root.addEventListener("pointermove", (e) => {
      const from = this.pulled;
      if (from?.id !== e.pointerId) return;
      if (!isFollowing()) this.on.client.camera.drag(e.clientX - from.x, e.clientY - from.y);
      from.x = e.clientX, from.y = e.clientY;
    });
    for (const type of ["pointerup", "pointercancel"] as const) {
      root.addEventListener(type, (e) => (down.delete(e.pointerId), this.pulled?.id === e.pointerId && (this.pulled = null)));
    }
  }

  /** The camera on the mayor, when he works alone (or off him, whatever he does). */
  private offer(): void {
    const on = isFollowing(), now = on ? "on" : this.on.mayor() === "auto" ? "off" : "";
    if (now === this.offered) return;
    this.offered = now, this.follow.hidden = !now;
    this.follow.replaceChildren(...now ? [followButton(true)] : []);
  }

  /** No key reaches the hidden town, nor walks the player away. */
  private key(e: KeyboardEvent): void {
    if (!this.shown) return;
    e.stopImmediatePropagation();
    if (e.ctrlKey || e.metaKey) return;
    if (e.code === FIXED_KEYS.close || actionOf(liveKeys(), e) === "ciel" && !e.repeat) this.set(false);
    else {
      const walk = walkCode(e);
      if (walk) this.keys.add(walk);
      else if (!zoomKey(e, this.on.client)) return;
    }
    e.preventDefault();
  }

  private borrow(): void {
    const block = !this.taken && document.querySelector('.hud-left > [data-block="mayor-log"]');
    if (!block) return;
    this.taken = { block, from: block.parentElement!, before: block.nextElementSibling };
    this.column.append(block);
  }

  private giveBack(): void {
    const t = this.taken;
    if (t) t.from.insertBefore(t.block, t.before?.parentElement === t.from ? t.before : null);
    this.taken = null;
  }

  private look(): void {
    if (!this.shown) return;
    if (!this.on.playing()) return this.set(false);
    this.borrow();
    this.offer();
  }
}
