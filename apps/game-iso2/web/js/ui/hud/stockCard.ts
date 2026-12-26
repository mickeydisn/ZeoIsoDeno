/// <reference lib="dom" />
/** Under the map: everything owned, by group, a picture and a count each. It folds, and scrolls inside. */
import { h } from "../../../../../../libs/web/dom.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { gameStore } from "../../../../../../libs/web/gameUi/packedStore.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { itemTitle, shortNumber, type StockGroup, stockGroups, type StockItem } from "./stockModel.ts";

export const STOCK_KEY = "zeoiso-stocks";
const isOpen = (): boolean => !globalThis.localStorage || gameStore().getItem(STOCK_KEY) !== "0";

export class StockCard {
  private open = isOpen();
  private shown: string | null = null;
  /** The cells shown, to change a count in place. */
  private cells = new Map<string, { root: HTMLElement; count: HTMLElement; title: string }>();
  private kinds = h("small", {});
  private head = h("button", { type: "button", class: "i2-stock-head", onclick: () => this.fold() }, h("h3", {}, "Stocks"), this.kinds, h("i", {}));
  private body = h("div", { class: "i2-stock-body" });
  readonly root = h("div", { class: "i2-stock i2-panel" }, this.head, this.body);

  constructor() {
    this.fold(this.open);
  }

  private fold(open = !this.open): void {
    if (open !== this.open && globalThis.localStorage) gameStore().setItem(STOCK_KEY, open ? "1" : "0");
    this.open = open;
    this.body.hidden = !open;
    this.head.setAttribute("aria-expanded", String(open));
  }

  update(s: GameState, rules: Rules): void {
    const groups = stockGroups(s, rules), key = groups.map((g) => g.items.map((i) => i.id).join()).join("|");
    if (key !== this.shown) {
      this.shown = key;
      this.draw(groups);
    }
    for (const i of groups.flatMap((g) => g.items)) this.set(i);
  }

  private set(i: StockItem): void {
    const cell = this.cells.get(i.id)!, title = itemTitle(i);
    if (title === cell.title) return;
    cell.title = cell.root.title = title;
    cell.root.setAttribute("aria-label", title);
    cell.count.textContent = shortNumber(i.n);
  }

  /** The squares again: only when an item comes or goes. The place read is kept. */
  private draw(groups: StockGroup[]): void {
    const top = this.body.scrollTop, kinds = groups.reduce((n, g) => n + g.items.length, 0);
    this.cells.clear();
    this.kinds.textContent = kinds ? `${kinds} ${kinds > 1 ? "sortes" : "sorte"}` : "";
    this.body.replaceChildren(...(groups.length ? groups.map((g) =>
      h("section", { dataset: { group: g.id } }, h("h4", {}, g.label), h("div", { class: "i2-stock-grid" }, ...g.items.map((i) => this.cell(i))))) : [h("p", {}, "Rien en stock pour le moment.")]));
    this.body.scrollTop = top;
  }

  private cell(i: StockItem): HTMLElement {
    const count = h("b", {}), root = h("span", { class: "i2-stock-cell", dataset: { item: i.id }, attrs: { role: "img" } }, h("i", { style: { "background-image": `url(${iconUrl(i.id)})` } }), count);
    this.cells.set(i.id, { root, count, title: "" });
    return root;
  }
}
