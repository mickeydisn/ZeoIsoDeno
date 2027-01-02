/// <reference lib="dom" />
/** The button of the screen that goes from the slant view to the one from above, and back: the same in « La Fonderie », « Le Rempart » and « Les Foyers ». */
import { h } from "../../../../../libs/web/dom.ts";

const SIGNS = {
  top: '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>',
  iso: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
};
export const FLIP_SAYS = { top: "Vue de dessus", iso: "Vue de côté" } as const;
/** It shows the view a press brings. `view`: once there is one. */
export class Flip {
  readonly el = h("button", { type: "button", onclick: () => this.press() });
  constructor(private view: () => { readonly mode: "iso" | "top"; swap(): void } | undefined) { this.show(); }
  /** The view a press brings. */
  get next(): "iso" | "top" { return this.view()?.mode === "top" ? "iso" : "top"; }
  press(): void { this.view()?.swap(), this.show(); }
  private show(): void {
    const says = FLIP_SAYS[this.next], sign = h("span", { class: "fico" });
    sign.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${SIGNS[this.next]}</svg>`;
    this.el.replaceChildren(sign), this.el.title = says, this.el.setAttribute("aria-label", says);
  }
}
