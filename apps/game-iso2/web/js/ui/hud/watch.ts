/// <reference lib="dom" />
/**
 * "Vue du ciel": the panels fade away, and the view stays as it is, at the same zoom, on who it was (the player, or
 * the mayor when he is followed). A light screen is left: the way out, the mayor's journal under it, the day, its
 * speed, the people and the stocks (closed at first). The world under it takes no click and no key; the panels come
 * back as they were.
 */
import type { SceneCamera } from "@iso-engine/iso/camera.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { emit } from "../../../../../../libs/web/gameUi/events.ts";
import { button } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { actionOf, FIXED_KEYS, liveKeys } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { listenPinch, listenWheel, zoomKey } from "../../play/hand/zoomInput.ts";

export interface Watched {
  client: { camera: SceneCamera; readonly window: Parameters<SceneCamera["pinch"]>[2] };
  /** Is the game being played (not the title)? */
  playing(): boolean;
  /** The player stops walking. */
  hold(): void;
}

/** Milliseconds between two looks: is it still a game, is the journal there. */
const LOOK = 200;

export class Watch {
  /** At the left, as the column it stands for: the way out, and under it the journal, borrowed from the column. */
  private column = h("div", { class: "watch-left" },
    h("div", { class: "sky ui" }, button({ text: "Quitter", icon: "close", key: "Échap", wide: true, data: { do: "unwatch" }, press: () => this.set(false) })));
  readonly root = h("div", { class: "watch ui", hidden: true }, this.column);
  /** Where the journal was taken from, to put it back. */
  private taken: { block: Element; from: Element; before: Element | null } | null = null;

  constructor(private on: Watched) {
    listenWheel(this.root, on.client);
    listenPinch(this.root, on.client);
    for (const type of ["contextmenu", "pointerdown", "mousedown"]) this.root.addEventListener(type, (e) => e.stopPropagation());
    // the journal scrolls: the wheel over it zooms nothing
    this.column.addEventListener("wheel", (e) => e.stopPropagation());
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
    if (on) this.borrow();
    else this.giveBack();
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
  }
}
