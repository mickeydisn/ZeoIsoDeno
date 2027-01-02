/// <reference lib="dom" />
/** The settings of a building in hand (turn, in a row, copy, undo), above the bar. */
import { h } from "../../../../../../libs/web/dom.ts";
import { handButton } from "../strips/pieces.ts";
import type { HandButton, ShellHost } from "../types.ts";

export class HandParams {
  readonly root = h("div", { class: "params ui-box ui-row", hidden: true, attrs: { role: "toolbar", "aria-label": "Outil en main" } });
  private key = "";
  private list: HandButton[] = [];

  constructor(private shell: () => ShellHost) {}

  render(): void {
    this.list = this.shell().hand?.() ?? [];
    const key = JSON.stringify(this.list);
    if (key === this.key) return;
    this.key = key;
    this.root.hidden = !this.list.length;
    // the list changes at each drawing: the button asks the one of now
    this.root.replaceChildren(...this.list.map((b) => handButton({ ...b, press: () => this.list.find((x) => x.id === b.id)?.press() })));
  }
}
