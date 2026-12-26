/// <reference lib="dom" />
/** The help card of a system that just opened, as one line: its text and "Compris" when opened. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { HelpCard } from "../../../../../../libs/web/gameUi/help/helpCards.ts";
import { icon } from "../icons.ts";
import { Block, button, foldLine, type Folds } from "./block.ts";

export class HelpBlock extends Block {
  private card: HelpCard | null = null;

  constructor(private folds: Folds) {
    super("help");
  }

  take(card?: HelpCard): void {
    this.card = card ?? null;
  }

  update(): void {
    const help = this.card?.current;
    if (!help) return this.draw(null, () => []);
    const open = this.folds.isOpen("help");
    this.draw(help.id, () => {
      const head = foldLine(open, `Aide : ${help.title}`, () => (this.folds.flip("help"), this.update()),
        icon("help"), h("span", { class: "i2-col-text" }, h("small", {}, "Aide"), h("span", {}, help.title)));
      return open ? [head, h("div", { class: "i2-col-body" }, h("p", {}, help.text), button("ok", "Compris", () => (this.card!.understood(), this.update())))] : [head];
    }, open);
  }
}
