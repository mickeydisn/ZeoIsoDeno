/// <reference lib="dom" />
/** The help card of a system that just opened, as one line: its text and "Compris" when opened. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { HelpCard } from "../../../../../../libs/web/gameUi/help/helpCards.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { fold, grow } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { act, Block, type Folds, inside } from "./block.ts";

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
      const head = fold(open, `Aide : ${help.title}`, () => (this.folds.flip("help"), this.update()),
        icon("help"), grow(help.title));
      return open ? [head, inside(h("p", {}, help.text), act("ok", "Compris", () => (this.card!.understood(), this.update())))] : [head];
    }, open);
  }
}
