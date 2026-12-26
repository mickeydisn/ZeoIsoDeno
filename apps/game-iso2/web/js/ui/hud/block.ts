/// <reference lib="dom" />
/**
 * A block of the left column: one thin line, and for some what opens under it. It is drawn again only when what it
 * says changes, its elements staying (a click or the scroll is never lost). What is open is kept, as for the stocks.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { gameStore } from "../../../../../../libs/web/gameUi/packedStore.ts";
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
  protected main = h("div", { class: "i2-col-main" });
  private drawn = "";

  constructor(name: string) {
    this.root = h("section", { class: `i2-col i2-col-${name}`, hidden: true }, this.main);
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
    this.root.className = `${this.root.className.replace(/ open\b/g, "")}${open ? " open" : ""}`;
    morph(this.main, make());
  }
}

/** The line of a block that opens: a click opens it, a second one closes it. */
export const foldLine = (open: boolean, label: string, flip: () => void, ...content: Node[]): HTMLButtonElement =>
  h("button", { type: "button", class: "i2-line", dataset: { do: "fold" }, attrs: { "aria-expanded": String(open), "aria-label": label }, onclick: flip }, ...content, h("i", { class: "i2-chev" }));

export const button = (what: string, text: string, press: () => void, cls = "i2-btn small"): HTMLButtonElement =>
  h("button", { type: "button", class: cls, dataset: { do: what }, onclick: press }, text);
