/// <reference lib="dom" />
/** Everything owned, by group: a square with its count each, a red arrow when it goes down. It folds, and scrolls inside. */
import { h } from "../../../../../../libs/web/dom.ts";
import { listen } from "../../../../../../libs/web/gameUi/events.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { fold, grow, note } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { gameStore } from "../../../../../../libs/web/gameUi/games/packedStore.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { itemTitle, shortNumber, type StockGroup, stockGroups, type StockItem } from "./stockModel.ts";

export const STOCK_KEY = "zeoiso-stocks";
const isOpen = (): boolean => !globalThis.localStorage || gameStore().getItem(STOCK_KEY) !== "0";
/** Game seconds between two readings of what goes down, and the share lost that is said. */
const TREND = 45, LOST = 0.03;
const ACROSS = 5;

export class StockCard {
  private open = isOpen();
  /** In "Vue du ciel": closed at first, nothing of it is kept, and a good opens no window. */
  private inSky = false;
  private shown: string | null = null;
  /** The squares shown, to change a count in place. */
  private cells = new Map<string, { root: HTMLElement; count: HTMLElement; title: string }>();
  private before = { at: -Infinity, n: new Map<string, number>() };
  private falls = new Set<string>();
  private kinds = h("small", {});
  private head = fold(this.open, "Stocks", () => this.flip(), icon("bag"), grow("Stocks"), this.kinds);
  private body = h("div", { class: "stock-in ui-scroll", hidden: !this.open });
  readonly root = h("div", { class: "stock ui-box" }, this.head, this.body);

  /** `pick`: a click on a good. */
  constructor(private pick: (item: string) => void = () => {}) {
    listen("zeoiso-sky-shown", (on) => {
      this.inSky = !!on;
      this.show(!on && isOpen());
    });
  }

  private flip(): void {
    this.show(!this.open);
    if (!this.inSky && globalThis.localStorage) gameStore().setItem(STOCK_KEY, this.open ? "1" : "0");
  }

  private show(open: boolean): void {
    this.open = open;
    this.body.hidden = !this.open;
    this.head.setAttribute("aria-expanded", String(this.open));
  }

  update(s: GameState, rules: Rules): void {
    const groups = stockGroups(s, rules), items = groups.flatMap((g) => g.items), key = groups.map((g) => g.items.map((i) => i.id).join()).join("|");
    this.trend(s.time, items);
    if (key !== this.shown) {
      this.shown = key;
      this.draw(groups);
    }
    for (const i of items) this.set(i);
  }

  private trend(now: number, items: StockItem[]): void {
    const { at, n } = this.before;
    if (now >= at && now - at < TREND) return;
    this.falls = new Set(now < at ? [] : items.filter((i) => (n.get(i.id) ?? 0) * (1 - LOST) > i.n).map((i) => i.id));
    this.before = { at: now, n: new Map(items.map((i) => [i.id, i.n])) };
  }

  private set(i: StockItem): void {
    const cell = this.cells.get(i.id)!, down = this.falls.has(i.id), title = `${itemTitle(i)}${down ? " (en baisse)" : ""}`;
    if (title === cell.title) return;
    cell.title = cell.root.title = title;
    cell.root.setAttribute("aria-label", title);
    cell.root.className = `ui-sq${down ? " down" : ""}`;
    cell.count.textContent = shortNumber(i.n);
  }

  /** The squares again: only when an item comes or goes. The place read is kept. */
  private draw(groups: StockGroup[]): void {
    const top = this.body.scrollTop, kinds = groups.reduce((n, g) => n + g.items.length, 0);
    this.cells.clear();
    this.kinds.textContent = kinds ? `${kinds} ${kinds > 1 ? "sortes" : "sorte"}` : "";
    this.body.replaceChildren(...(groups.length
      ? groups.map((g) => h("section", { dataset: { group: g.id } }, h("small", {}, g.label), squares(g.items.map((i) => this.cell(i)), { across: ACROSS })))
      : [note("Rien en stock pour le moment.")]));
    this.body.scrollTop = top;
  }

  private cell(i: StockItem): HTMLElement {
    const root = square({ id: i.id, title: "", n: "", press: () => void (this.inSky || this.pick(i.id)) });
    root.dataset.item = i.id;
    this.cells.set(i.id, { root, count: root.lastElementChild as HTMLElement, title: "" });
    return root;
  }
}
