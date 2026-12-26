/// <reference lib="dom" />
/** The bottom strip: big round tools that scroll with two arrows, the wheel or a finger. What it shows comes from ui/strips/. */
import { h } from "../../../../../../libs/web/dom.ts";
import { icon } from "../icons.ts";
import type { StripView } from "../types.ts";
import { busy, morph } from "./steady.ts";

export interface StripDef {
  id: string;
  /** Drawn again when this changes. */
  stamp(v: StripView): unknown;
  /** Fixed on the left: categories, a search, a big button. */
  lead?(v: StripView, again: () => void): (HTMLElement | null)[];
  body(v: StripView, again: () => void): (HTMLElement | null)[];
}

const kept = (list: (HTMLElement | null)[]) => list.filter((e): e is HTMLElement => !!e);

export class Strip {
  private lead = h("div", { class: "i2-strip-lead" });
  private line = h("div", { class: "i2-strip-line" });
  private arrows = [-1, 1].map((side) => h("button", { type: "button", class: `i2-strip-arrow ${side < 0 ? "left" : "right"}`, attrs: { "aria-label": side < 0 ? "Avant" : "Après" }, onclick: () => this.line.scrollBy({ left: side * this.line.clientWidth * 0.8, behavior: "smooth" }) }, icon(side < 0 ? "undo" : "redo")));
  readonly root = h("div", { class: "i2-strip", hidden: true }, this.lead, this.arrows[0], this.line, this.arrows[1]);
  private def: StripDef | null = null;
  private view: StripView | null = null;
  private stamp = "";

  constructor() {
    for (const a of this.arrows) a.replaceChildren(h("b", {}, a.classList.contains("left") ? "‹" : "›"));
    this.line.addEventListener("scroll", () => this.fades(), { passive: true });
    this.line.addEventListener("wheel", (e) => {
      if (e.deltaY) this.line.scrollLeft += e.deltaY;
      e.preventDefault();
    }, { passive: false });
    new ResizeObserver(() => this.fades()).observe(this.line);
  }

  show(def: StripDef | null): void {
    const other = def !== this.def;
    this.def = def;
    this.root.hidden = !def;
    this.root.dataset.strip = def?.id ?? "";
    this.stamp = "";
    if (other) this.line.replaceChildren(), this.lead.replaceChildren(), this.line.scrollLeft = 0;
    if (this.view) this.render(this.view);
  }

  render(v: StripView): void {
    this.view = v;
    if (!this.def) return;
    // not while it is pressed or slid; a stamp emptied (a click in it) is drawn at once
    const held = busy(this.root), stamp = JSON.stringify([v.tool, this.def.stamp(v)]);
    if (stamp === this.stamp || this.stamp && held) return;
    this.stamp = stamp;
    const again = () => {
      this.stamp = "";
      if (this.view) this.render(this.view);
    };
    const at = this.line.scrollLeft, field = this.lead.querySelector("input"), typing = document.activeElement === field && field;
    morph(this.lead, kept(this.def.lead?.(v, again) ?? []));
    morph(this.line, kept(this.def.body(v, again)));
    // written only when it moved: writing it stops a slide
    if (this.line.scrollLeft !== at) this.line.scrollLeft = at;
    if (typing) this.lead.querySelector("input")?.focus({ preventScroll: true });
    this.fades();
  }

  private fades(): void {
    const { scrollLeft, clientWidth, scrollWidth } = this.line, more = scrollWidth > clientWidth + 2;
    this.arrows[0].classList.toggle("gone", !more || scrollLeft < 4);
    this.arrows[1].classList.toggle("gone", !more || scrollLeft > scrollWidth - clientWidth - 4);
  }
}
