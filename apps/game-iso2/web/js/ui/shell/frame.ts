/// <reference lib="dom" />
/** One window: a head (picture, title in pixels, what is said, the cross), a body, a foot. frames.ts places them. */
import { h } from "../../../../../../libs/web/dom.ts";
import { icon, type IconName } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { button, closeButton } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { pixelText } from "../../../../../../libs/web/gameUi/kit/pixelText.ts";
import { type Box, isSmall } from "./place.ts";

/** Small (one thing), medium, large (a table), whole: all the room between the bars. */
export type FrameSize = "s" | "m" | "l" | "whole";

export interface FrameOptions {
  title: string;
  icon: IconName | HTMLElement;
  size: FrameSize;
  onClose?: () => void;
  /** Called while it is still on the page: what it showed can be read. */
  onLeave?: () => void;
}

export class Frame {
  /** Between the title and the cross: a count, a word, a switch. */
  readonly extra = h("div", { class: "said" });
  readonly note = h("p", { class: "win-note", attrs: { role: "status" } });
  readonly body = h("div", { class: "win-body ui-scroll" });
  readonly foot = h("footer", { class: "ui-foot" });
  readonly root: HTMLElement;
  private head: HTMLElement;
  private cross: HTMLElement;
  box: Box = { x: 0, y: 0, w: 0, h: 0 };
  /** The player put it there: nothing else moves it. */
  moved = false;
  /** Set beside a building (the bag): narrow while folded. */
  paired = false;
  folded = false;
  private more: HTMLElement | null = null;

  constructor(readonly id: string, readonly options: FrameOptions, close: () => void) {
    const { title, size } = options, picture = typeof options.icon === "string" ? icon(options.icon) : options.icon;
    this.cross = closeButton(close);
    this.head = h("header", { class: "ui-head" }, picture, pixelText(title), this.extra, this.cross);
    this.root = h("section", { class: `win ui-box ${size}`, dataset: { dialog: id }, attrs: { role: "dialog", "aria-label": title } }, this.head, this.note, this.body, this.foot);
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

  /** Narrow, what is made folded away (screen.css); `more`: the button that unfolds it. */
  fold(folded: boolean, flip: () => void): void {
    this.folded = folded;
    this.root.classList.toggle("folded", folded);
    this.more?.remove?.();
    this.more = null;
    if (!this.paired) return;
    this.more = button({ text: folded ? "Fabriquer" : "Replier", mini: true, title: folded ? "Montrer ce qui se fabrique" : "Ne garder que le sac", data: { do: "unfold" }, press: flip });
    this.head.insertBefore(this.more, this.cross);
  }

  /** « Retour » to the window whose link led here. */
  offerBack(back: () => void): void {
    this.head.insertBefore(button({ text: "Retour", mini: true, title: "Revenir à la fenêtre d'avant", attrs: { "data-back": "" }, press: back }), this.cross);
  }
}
