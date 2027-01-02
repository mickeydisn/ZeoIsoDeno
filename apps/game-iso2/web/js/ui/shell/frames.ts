/// <reference lib="dom" />
/**
 * The windows of the game (frame.ts). Several can be open, each is dragged by its head (a double click puts it back),
 * the one touched comes in front, and Escape closes the one in front. A building and the bag stand side by side; two
 * others that do not both fit leave only the newer one. The widths are in the theme.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { Frame, type FrameOptions } from "./frame.ts";
import { loadSpots, saveSpots } from "./kept.ts";
import { beside, besideColumn, type Box, GAP, inside, isSmall, placeNew } from "./place.ts";

export { Frame, type FrameOptions, type FrameSize } from "./frame.ts";

const BUILDINGS = ["building", "grow", "outpost"];
const isBuilding = (id: string): boolean => BUILDINGS.includes(id);

export class Frames {
  readonly root = h("div", { class: "wins" });
  /** From the back to the front. */
  private open_: Frame[] = [];
  /** Where the player left each one. */
  private left = loadSpots();
  /** One window takes the place of another: nothing is arranged in between. */
  private held = false;
  /** A click in a window, while it is being handled: where from, how to go back, what it opened. */
  private link: { from: Frame; back: () => void; opened?: Frame } | null = null;
  /** What Escape shuts before any window (a small panel, a drag): true when it did. The last added first. */
  readonly escapes: (() => boolean)[] = [];
  /** Told when a window comes or goes, however it was asked. */
  changed: (id: string, open: boolean) => void = () => {};
  /** How to show again what a window shows now; set by the screen. */
  snapshot: (id: string) => (() => void) | null = () => null;

  /** `area`: the room between the bars, in the page. */
  constructor(private area: () => Box & { clear?: number }) {
    this.root.addEventListener("pointerdown", (e) => this.press(e));
    this.root.addEventListener("dblclick", (e) => this.home(e));
    this.root.addEventListener("click", (e) => this.follow(e), true);
    // after every listener of the click
    globalThis.addEventListener("click", () => this.arrived());
    // the world under a window hears nothing
    for (const type of ["pointerdown", "mousedown", "wheel", "contextmenu"]) this.root.addEventListener(type, (e) => e.stopPropagation());
    globalThis.addEventListener("resize", () => this.fit());
  }

  get isOpen(): boolean {
    return this.open_.length > 0;
  }
  has(id: string): boolean {
    return this.open_.some((f) => f.id === id);
  }
  get(id: string): Frame | undefined {
    return this.open_.find((f) => f.id === id);
  }

  open(id: string, options: FrameOptions): Frame {
    // the bonus window leaves for any other: its line stays in "À faire"
    if (id !== "choice") this.close("choice");
    const there = this.get(id);
    if (there) return this.front(there), there;
    const frame = new Frame(id, options, () => this.close(id)), area = this.area(), whole = options.size === "whole";
    // one at a time on a phone: the one behind would only be in the way
    if (isSmall(area) || whole) this.closeAll();
    this.root.append(frame.root);
    this.open_.push(frame);
    this.place(frame);
    this.order();
    if (this.link) this.link.opened = frame;
    this.changed(id, true);
    if (!this.held) this.settle(frame);
    return frame;
  }

  close(id: string): boolean {
    const frame = this.get(id);
    if (!frame) return false;
    frame.options.onLeave?.();
    this.open_ = this.open_.filter((f) => f !== frame);
    frame.root.remove();
    this.order();
    frame.options.onClose?.();
    this.changed(id, false);
    if (!this.held) this.pair();
    return true;
  }

  /** `open` shows the window `id` where the one of `from` was. */
  swap(from: string[], id: string, open: () => void): void {
    const old = from.map((i) => this.get(i)).find((f) => !!f);
    this.held = true;
    try {
      open();
    } finally {
      this.held = false;
    }
    const frame = this.get(id), area = this.area();
    if (!frame) return this.pair();
    if (old && old !== frame && frame.options.size !== "whole" && !isSmall(area)) {
      const { w, h: high } = frame.measure(), edge = area.x + area.w;
      // one that stood against the right edge stays against it
      const x = old.box.x + old.box.w >= edge - 2 ? edge - w : old.box.x;
      frame.moved = old.moved;
      frame.put(inside({ x, y: old.box.y, w, h: high }, area), area);
    }
    this.settle(frame);
  }

  /** The bag beside a building shows what is made again. */
  unfold(id: string): void {
    const frame = this.get(id);
    if (frame?.folded) this.flip(frame);
  }

  /** Escape: what lies over the windows, else the one in front. False when there was nothing. */
  closeTop(): boolean {
    if ([...this.escapes].reverse().some((shut) => shut())) return true;
    const top = this.open_.at(-1);
    return !!top && this.close(top.id);
  }
  closeAll(): void {
    for (const f of [...this.open_]) this.close(f.id);
  }

  /** The room changed (page, bars): every window is whole again, those the player did not move at the edge they came to. */
  fit(): void {
    const area = this.area();
    for (const f of this.open_) {
      const { w, h: high } = f.measure();
      const alone = !f.moved && this.open_.length === 1;
      f.put(f.options.size === "whole" || isSmall(area) ? area : alone ? placeNew(w, high, besideColumn(area, w), []) : inside({ ...f.box, w, h: high }, area), area);
    }
    this.pair();
  }

  private place(frame: Frame): void {
    const area = this.area(), { w, h: high } = frame.measure(), kept = this.left.get(frame.id);
    const others = this.open_.filter((f) => f !== frame).map((f) => f.box);
    frame.moved = !!kept;
    frame.put(frame.options.size === "whole" || isSmall(area) ? area : kept ? inside({ ...kept, w, h: high }, area) : placeNew(w, high, besideColumn(area, w), others), area);
  }

  /** A new window: the older ones it cannot stand beside leave (a building is concerned), the bag finds its side. */
  private settle(frame: Frame): void {
    this.pair();
    const area = this.area(), at = this.open_.indexOf(frame);
    if (frame.id === "choice") return;
    for (const old of this.open_.slice(0, Math.max(0, at))) {
      const ids = [frame.id, old.id];
      if (!ids.some(isBuilding) || ids.includes("bag")) continue;
      if (old.measure().w + GAP + frame.measure().w > area.w) this.close(old.id);
    }
  }

  /** The bag and a building, both whole on the screen, the left column in sight when there is room for it. */
  private pair(): void {
    const bag = this.get("bag");
    if (!bag) return;
    const area = this.area(), building = this.open_.findLast((f) => isBuilding(f.id)), paired = !!building && !isSmall(area);
    if (paired !== bag.paired) {
      bag.paired = paired;
      bag.fold(paired, () => this.flip(bag));
      if (!paired) bag.put(inside({ ...bag.box, ...bag.measure() }, area), area);
    }
    if (!paired || !bag.folded || bag.moved) return;
    const a = bag.measure(), b = building!.measure(), room = besideColumn(area, a.w + GAP + b.w);
    let at = { ...building!.box, ...b };
    if (!building!.moved) at = inside({ ...at, x: room.x + room.w - b.w }, room);
    let mine = beside(a.w, a.h, at, room) ?? beside(a.w, a.h, at, area);
    if (!mine) {
      at = inside({ ...at, x: area.x + area.w - b.w }, area);
      mine = beside(a.w, a.h, at, area) ?? inside({ x: area.x, y: at.y, w: a.w, h: a.h }, area);
    }
    building!.put(at, area);
    bag.put(mine, area);
  }

  /** « Fabriquer » and « Replier ». */
  private flip(bag: Frame): void {
    const area = this.area();
    bag.fold(!bag.folded, () => this.flip(bag));
    bag.put(inside({ ...bag.box, ...bag.measure() }, area), area);
    this.front(bag);
    this.pair();
  }

  private follow(e: Event): void {
    const target = e.target as HTMLElement, at = target.closest<HTMLElement>(".win"), from = this.open_.find((f) => f.root === at);
    const back = from && !target.closest("[data-close], [data-back]") ? this.snapshot(from.id) : null;
    this.link = back ? { from: from!, back } : null;
  }

  /** The link closed or replaced its window and opened another: that one offers the way back, one level. */
  private arrived(): void {
    const link = this.link;
    this.link = null;
    const to = link?.opened;
    if (!to || this.open_.includes(link.from) || !this.open_.includes(to)) return;
    to.offerBack(() => {
      this.swap([to.id], link.from.id, () => (this.close(to.id), link.back()));
    });
  }

  private front(frame: Frame): void {
    this.open_ = [...this.open_.filter((f) => f !== frame), frame];
    this.order();
  }

  private order(): void {
    this.open_.forEach((f, i) => (f.root.style.zIndex = String(i + 1)));
  }

  /** The window whose head is under the event, when it can be moved. */
  private headOf(e: Event): { frame: Frame; head: HTMLElement } | null {
    const target = e.target as HTMLElement, frame = this.open_.find((f) => f.root === target.closest<HTMLElement>(".win"));
    const head = target.closest<HTMLElement>(".ui-head");
    if (!frame || !head || target.closest("button, input") || frame.options.size === "whole" || isSmall(this.area())) return null;
    return { frame, head };
  }

  /** A double click on the head: back to its own place. */
  private home(e: Event): void {
    const on = this.headOf(e);
    if (!on) return;
    this.left.delete(on.frame.id);
    saveSpots(this.left);
    this.place(on.frame);
    this.pair();
  }

  private press(e: PointerEvent): void {
    const at = (e.target as HTMLElement).closest<HTMLElement>(".win"), touched = this.open_.find((f) => f.root === at);
    if (!touched) return;
    this.front(touched);
    const on = this.headOf(e);
    if (!on) return;
    const { frame, head } = on;
    e.preventDefault();
    head.setPointerCapture(e.pointerId);
    const from = { x: e.clientX - frame.box.x, y: e.clientY - frame.box.y }, size = frame.measure();
    const move = (m: PointerEvent) => {
      const area = this.area(), to = inside({ w: size.w, h: size.h, x: m.clientX - from.x, y: m.clientY - from.y }, area);
      // a press that does not slide is not a move
      if (to.x === frame.box.x && to.y === frame.box.y) return;
      frame.moved = true;
      frame.put(to, area);
      this.left.set(frame.id, frame.box);
    };
    const up = () => {
      head.removeEventListener("pointermove", move);
      for (const end of ["pointerup", "pointercancel"]) head.removeEventListener(end, up);
      saveSpots(this.left);
    };
    head.addEventListener("pointermove", move);
    for (const end of ["pointerup", "pointercancel"]) head.addEventListener(end, up);
  }
}
