/// <reference lib="dom" />
/** The floating settings of a building in hand (turn, in a row, copy, undo), above the strip like those of a brush in the creation mode. */
import { h } from "../../../../../../libs/web/dom.ts";
import { icon } from "../icons.ts";
import type { HandButton, ShellHost } from "../types.ts";

export class HandParams {
  readonly root = h("div", { class: "i2-params", hidden: true, attrs: { role: "toolbar", "aria-label": "Outil en main" } });
  private key = "";
  private list: HandButton[] = [];

  constructor(private shell: () => ShellHost) {
    // the list changes at each drawing: the button asks the one of now
    this.root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-hand]"), one = this.list.find((x) => x.id === b?.dataset.hand);
      if (one && !one.off) one.press();
    });
  }

  render(): void {
    this.list = this.shell().hand?.() ?? [];
    const key = JSON.stringify(this.list);
    if (key === this.key) return;
    this.key = key;
    this.root.hidden = !this.list.length;
    this.root.replaceChildren(...this.list.map((b) =>
      h("button", { type: "button", class: `i2-param${b.on ? " on" : ""}${b.off ? " off" : ""}`, dataset: { hand: b.id }, attrs: { title: b.off ? `${b.label} : ${b.off}` : b.label, "aria-pressed": String(!!b.on), ...(b.off ? { "aria-disabled": "true" } : {}) } },
        icon(b.icon), h("small", {}, b.label), b.key ? h("kbd", {}, b.key) : null)));
  }
}
