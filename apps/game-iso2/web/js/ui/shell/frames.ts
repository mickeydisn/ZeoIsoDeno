/// <reference lib="dom" />
/**
 * The windows of the game: a head (picture, title in pixels, what is said, the cross), a body, a foot. Several can be
 * open, each is dragged by its head, the one touched comes in front, and Escape closes the one in front. The widths
 * are in the theme (--win-s, --win-m, --win-l); a window is as high as what it holds, never more than the room left.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { icon, type IconName } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { closeButton } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { pixelText } from "../../../../../../libs/web/gameUi/kit/pixelText.ts";
import { type Box, inside, isSmall, placeNew } from "./place.ts";

/** Small (one thing), medium, large (a table), whole: all the room between the bars. */
export type FrameSize = "s" | "m" | "l" | "whole";

export interface FrameOptions {
  title: string;
  icon: IconName | HTMLElement;
  size: FrameSize;
  /** Opens at that edge, so that what it speaks of stays in sight. */
  aside?: "left" | "right";
  onClose?: () => void;
}

export class Frame {
  /** Between the title and the cross: a count, a word, a switch. */
  readonly extra = h("div", { class: "said" });
  readonly note = h("p", { class: "win-note", attrs: { role: "status" } });
  readonly body = h("div", { class: "win-body ui-scroll" });
  readonly foot = h("footer", { class: "ui-foot" });
  readonly root: HTMLElement;
  box: Box = { x: 0, y: 0, w: 0, h: 0 };
  /** The player put it there: nothing else moves it. */
  moved = false;

  constructor(readonly id: string, readonly options: FrameOptions, close: () => void) {
    const { title, size } = options, picture = typeof options.icon === "string" ? icon(options.icon) : options.icon;
    this.root = h("section", { class: `win ui-box ${size}`, dataset: { dialog: id }, attrs: { role: "dialog", "aria-label": title } },
      h("header", { class: "ui-head" }, picture, pixelText(title), this.extra, closeButton(close)), this.note, this.body, this.foot);
  }

  /** What is said in small beside the title. */
  say(text: string): void {
    if (this.extra.textContent !== text) this.extra.replaceChildren(h("small", {}, text));
  }

  put(at: Box, area: Box): void {
    this.box = at;
    const whole = this.options.size === "whole" || isSmall(area);
    Object.assign(this.root.style, { left: `${at.x}px`, top: `${at.y}px`, maxHeight: `${area.y + area.h - at.y}px`, width: whole ? `${area.w}px` : "", height: whole ? `${area.h}px` : "" });
  }

  /** Its size as drawn. */
  measure(): { w: number; h: number } {
    return { w: this.root.offsetWidth, h: this.root.offsetHeight };
  }
}

export class Frames {
  readonly root = h("div", { class: "wins" });
  /** From the back to the front. */
  private open_: Frame[] = [];
  /** Where the player left each one. */
  private left = new Map<string, Box>();
  /** Told when a window comes or goes, however it was asked. */
  changed: (id: string, open: boolean) => void = () => {};

  /** `area`: the room between the bars, in the page. */
  constructor(private area: () => Box) {
    this.root.addEventListener("pointerdown", (e) => this.press(e));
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
    const there = this.get(id);
    if (there) return this.front(there), there;
    const frame = new Frame(id, options, () => this.close(id)), area = this.area(), whole = options.size === "whole";
    // one at a time on a phone: the one behind would only be in the way
    if (isSmall(area) || whole) this.closeAll();
    this.root.append(frame.root);
    const { w, h: high } = frame.measure(), kept = this.left.get(id);
    frame.moved = !!kept;
    frame.put(whole || isSmall(area) ? area : kept ? inside({ ...kept, w, h: high }, area) : placeNew(w, high, area, this.open_.map((f) => f.box), options.aside), area);
    this.open_.push(frame);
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

  /** The room changed (page, bars): every window is whole again, those the player did not move at the edge they came to. */
  fit(): void {
    const area = this.area();
    for (const f of this.open_) {
      const { w, h: high } = f.measure();
      const alone = !f.moved && this.open_.length === 1;
      f.put(f.options.size === "whole" || isSmall(area) ? area : alone ? placeNew(w, high, area, [], f.options.aside) : inside({ ...f.box, w, h: high }, area), area);
    }
  }

  private front(frame: Frame): void {
    this.open_ = [...this.open_.filter((f) => f !== frame), frame];
    this.order();
  }

  private order(): void {
    this.open_.forEach((f, i) => (f.root.style.zIndex = String(i + 1)));
  }

  private press(e: PointerEvent): void {
    const at = (e.target as HTMLElement).closest<HTMLElement>(".win"), frame = this.open_.find((f) => f.root === at);
    if (!frame) return;
    this.front(frame);
    const head = (e.target as HTMLElement).closest<HTMLElement>(".ui-head");
    if (!head || (e.target as HTMLElement).closest("button, input") || frame.options.size === "whole" || isSmall(this.area())) return;
    e.preventDefault();
    head.setPointerCapture(e.pointerId);
    const from = { x: e.clientX - frame.box.x, y: e.clientY - frame.box.y }, size = frame.measure();
    const move = (m: PointerEvent) => {
      const area = this.area();
      frame.moved = true;
      frame.put(inside({ w: size.w, h: size.h, x: m.clientX - from.x, y: m.clientY - from.y }, area), area);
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
