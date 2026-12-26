/// <reference lib="dom" />
/**
 * The dialogs of the game: the grey rounded panel of the creation mode (head, body, foot), but several can be open, each is
 * dragged by its head, the one touched comes in front, and Escape closes the one in front.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { icon, type IconName } from "../icons.ts";
import { type Box, clearOf, inside, isSmall, placeNew, sideBySide } from "./place.ts";

export interface FrameOptions {
  title: string;
  icon: IconName | HTMLElement;
  /** The size wanted, in pixels at normal text size; it never leaves the room between the bars. */
  width: number;
  height: number;
  /** As high as what it holds, up to `height`. */
  fit?: boolean;
  onClose?: () => void;
  /** Opens at that edge, so that what it speaks of stays in sight. */
  aside?: "left" | "right";
}

export class Frame {
  readonly title = h("h2", {});
  /** Between the title and the cross: a count, a switch. */
  readonly extra = h("div", { class: "i2-dlg-extra" });
  readonly note = h("p", { class: "i2-dlg-note", attrs: { role: "status" } });
  readonly body = h("div", { class: "i2-dlg-body" });
  readonly foot = h("footer", { class: "i2-dlg-foot" });
  readonly root: HTMLElement;
  box: Box = { x: 0, y: 0, w: 0, h: 0 };
  /** The player put it there: nothing else moves it. */
  moved = false;

  constructor(readonly id: string, readonly options: FrameOptions, close: () => void) {
    this.title.textContent = options.title;
    const picture = typeof options.icon === "string" ? icon(options.icon) : options.icon;
    const cross = h("button", { type: "button", class: "i2-dlg-close", attrs: { title: "Fermer (Échap)", "aria-label": "Fermer" }, onclick: close }, icon("close"));
    this.root = h("section", { class: "i2-dlg", dataset: { dialog: id }, attrs: { role: "dialog", "aria-label": options.title } },
      h("header", { class: "i2-dlg-head" }, picture, this.title, this.extra, cross), this.note, this.body, this.foot);
  }

  put(box: Box): void {
    this.box = box;
    Object.assign(this.root.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, ...(this.options.fit ? { maxHeight: `${box.h}px` } : { height: `${box.h}px` }) });
  }
}

export class Frames {
  readonly root = h("div", { class: "i2-dialogs" });
  /** From the back to the front. */
  private open_: Frame[] = [];
  /** Where the player left each one. */
  private left = new Map<string, Box>();
  /** Told when a dialog comes or goes, however it was asked. */
  changed: (id: string, open: boolean) => void = () => {};

  /** `area`: the room between the bars, in the window. */
  constructor(private area: () => Box, private columns: () => [number, number] = () => [0, 0]) {
    this.root.addEventListener("pointerdown", (e) => this.press(e));
    // the world under a dialog hears nothing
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
    const there = this.get(id);
    if (there) return this.front(there), there;
    const frame = new Frame(id, options, () => this.close(id)), area = this.area(), { width: w, height: hh } = options;
    if (isSmall(area)) {
      // one at a time on a phone: the one behind would only be in the way
      this.closeAll();
      frame.put({ ...area });
    } else {
      const kept = this.left.get(id), last = this.open_.at(-1);
      const pair = !kept && this.open_.length === 1 && last && !last.moved ? sideBySide(last.box, Math.min(w, area.w), area) : null;
      if (pair) last!.put(pair.first);
      frame.moved = !!kept;
      const at = kept ? inside({ ...kept, w, h: hh }, area) : placeNew(w, hh, this.open_.length ? area : clearOf(area, w, ...this.columns()), this.open_.map((f) => f.box));
      // on the left over the advice cards; on the right beside its column, where the clock and the map stay in sight
      const [, right] = this.columns(), x = options.aside === "left" ? area.x : area.x + area.w - at.w - right;
      frame.put(options.aside && !kept ? inside({ ...at, x }, area) : at);
    }
    this.open_.push(frame);
    this.root.append(frame.root);
    this.order();
    this.changed(id, true);
    return frame;
  }

  close(id: string): boolean {
    const frame = this.get(id);
    if (!frame) return false;
    this.open_ = this.open_.filter((f) => f !== frame);
    frame.root.remove();
    this.order();
    frame.options.onClose?.();
    this.changed(id, false);
    return true;
  }

  /** Escape: the one in front. False when none is open. */
  closeTop(): boolean {
    const top = this.open_.at(-1);
    return !!top && this.close(top.id);
  }
  closeAll(): void {
    for (const f of [...this.open_]) this.close(f.id);
  }

  /** The room changed (window, bars): every dialog is whole again. */
  fit(): void {
    const area = this.area();
    for (const f of this.open_) f.put(isSmall(area) ? { ...area } : inside({ ...f.box, w: f.options.width, h: f.options.height }, area));
  }

  private front(frame: Frame): void {
    this.open_ = [...this.open_.filter((f) => f !== frame), frame];
    this.order();
  }

  private order(): void {
    this.open_.forEach((f, i) => {
      f.root.style.zIndex = String(i + 1);
      f.root.classList.toggle("is-front", i === this.open_.length - 1);
    });
  }

  private press(e: PointerEvent): void {
    const at = (e.target as HTMLElement).closest<HTMLElement>(".i2-dlg"), frame = this.open_.find((f) => f.root === at);
    if (!frame) return;
    this.front(frame);
    const head = (e.target as HTMLElement).closest<HTMLElement>(".i2-dlg-head");
    if (!head || (e.target as HTMLElement).closest("button, input") || isSmall(this.area())) return;
    e.preventDefault();
    head.setPointerCapture(e.pointerId);
    const from = { x: e.clientX - frame.box.x, y: e.clientY - frame.box.y };
    const move = (m: PointerEvent) => {
      frame.moved = true;
      frame.put(inside({ ...frame.box, x: m.clientX - from.x, y: m.clientY - from.y }, this.area()));
      this.left.set(frame.id, frame.box);
    };
    const up = () => {
      head.removeEventListener("pointermove", move);
      for (const end of ["pointerup", "pointercancel"]) head.removeEventListener(end, up);
    };
    head.addEventListener("pointermove", move);
    for (const end of ["pointerup", "pointercancel"]) head.addEventListener(end, up);
  }
}
