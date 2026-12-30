/// <reference lib="dom" />
/** The bar at the bottom: a head (what it is, its filters, the cross) and what it holds. What it shows comes from ui/strips/. */
import { h } from "../../../../../../libs/web/dom.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { closeButton, kept } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { pixelText } from "../../../../../../libs/web/gameUi/kit/pixelText.ts";
import type { StripView } from "../types.ts";
import { busy, morph } from "./steady.ts";
import { TAB_DEFS } from "./tabs.ts";

export interface StripDef {
  id: string;
  /** Drawn again when this changes. */
  stamp(v: StripView): unknown;
  /** In the place of the name of the bar: filters, a search. */
  head?(v: StripView, again: () => void): (HTMLElement | null)[];
  /** What to do now, in a line. */
  says?(v: StripView): string;
  body(v: StripView, again: () => void): (HTMLElement | null)[];
}

export class Strip {
  private head = h("header", { class: "ui-head" });
  private line = h("div", { class: "strip-line ui-scroll" });
  readonly root = h("div", { class: "strip ui-box", hidden: true }, this.head, this.line);
  private def: StripDef | null = null;
  private view: StripView | null = null;
  private stamp = "";

  constructor(private close: () => void) {
    // the wheel slides a line that has no height to scroll
    this.line.addEventListener("wheel", (e) => {
      if (!e.deltaY || this.line.scrollHeight > this.line.clientHeight + 1 || this.line.scrollWidth <= this.line.clientWidth) return;
      this.line.scrollLeft += e.deltaY;
      e.preventDefault();
    }, { passive: false });
  }

  show(def: StripDef | null): void {
    const other = def !== this.def;
    this.def = def;
    this.root.hidden = !def;
    this.root.dataset.strip = def?.id ?? "";
    this.stamp = "";
    if (other) this.line.replaceChildren(), this.head.replaceChildren(), this.line.scrollLeft = 0;
    if (this.view) this.render(this.view);
  }

  /** Back to the first card: another filter was chosen. */
  toStart(): void {
    this.line.scrollLeft = this.line.scrollTop = 0;
  }

  render(v: StripView): void {
    this.view = v;
    const def = this.def;
    if (!def) return;
    // not while it is pressed or slid; a stamp emptied (a click in it) is drawn at once
    const held = busy(this.root), stamp = JSON.stringify([v.tool, def.stamp(v)]);
    if (stamp === this.stamp || this.stamp && held) return;
    this.stamp = stamp;
    const again = () => {
      this.stamp = "";
      if (this.view) this.render(this.view);
    };
    const at = this.line.scrollLeft, field = this.head.querySelector("input"), typing = document.activeElement === field && field;
    const tab = TAB_DEFS.find((t) => t.id === def.id)!;
    morph(this.head, [
      ...(def.head ? kept(def.head(v, again)) : [icon(tab.icon), pixelText(tab.label)]),
      h("small", { class: "said ui-cut" }, def.says?.(v) ?? ""),
      closeButton(() => this.close()),
    ]);
    morph(this.line, kept(def.body(v, again)));
    // written only when it moved: writing it stops a slide
    if (this.line.scrollLeft !== at) this.line.scrollLeft = at;
    if (typing) this.head.querySelector("input")?.focus({ preventScroll: true });
  }
}
