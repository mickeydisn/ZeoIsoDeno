/// <reference lib="dom" />
/**
 * A block of the left column: one thin line, and for some what opens under it. It is drawn again only when what it
 * says changes, its elements staying (a click or the scroll is never lost). What is open is kept, as for the stocks.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { gameStore } from "../../../../../../libs/web/gameUi/games/packedStore.ts";
import { type Bit, button, type ButtonOptions, cls } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { busy, morph } from "../shell/steady.ts";

export const COLUMN_KEY = "zeoiso-colonne";

export class Folds {
  private open: Record<string, boolean> = {};

  constructor() {
    try {
      if (globalThis.localStorage) this.open = JSON.parse(gameStore().getItem(COLUMN_KEY) ?? "{}");
    } catch { /* an unreadable value: all as at first */ }
  }

  /** `first`: how it is before the player ever touched it. */
  isOpen(id: string, first = false): boolean {
    return this.open[id] ?? first;
  }

  flip(id: string, first = false): void {
    this.open[id] = !this.isOpen(id, first);
    if (globalThis.localStorage) gameStore().setItem(COLUMN_KEY, JSON.stringify(this.open));
  }
}

export class Block {
  readonly root: HTMLElement;
  /** What is drawn again; what stands after it in `root` stays. */
  protected main = h("div", {});
  private drawn = "";

  constructor(name: string) {
    this.root = h("section", { class: "block ui-box", dataset: { block: name }, hidden: true }, this.main);
  }

  /** `said`: all that the block says (null: nothing, it goes). */
  protected draw(said: unknown, make: () => Node[], open = false): void {
    if (said === null) {
      this.drawn = "";
      this.root.hidden = true;
      return;
    }
    const key = JSON.stringify([open, said]);
    // the player presses or scrolls in it: drawn at the next look
    if (key === this.drawn || this.drawn && busy(this.root)) return;
    this.drawn = key;
    this.root.hidden = false;
    this.root.className = cls("block ui-box", open && "open");
    morph(this.main, make());
  }
}

/** What is under the line of an open block. */
export const inside = (...list: Bit[]): HTMLElement => h("div", { class: "block-in ui-stack" }, ...list);

export const act = (what: string, text: string, press: () => void, more: Partial<ButtonOptions> = {}): HTMLButtonElement => button({ text, mini: true, data: { do: what }, press, ...more });
