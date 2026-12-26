/// <reference lib="dom" />
/**
 * The cards of the left column: "À faire" and one other stay open, the rest is one line, a small chip each. A
 * click on a chip opens its card in the place of the other one; a card that comes never takes the place of one open.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { icon, type IconName } from "../icons.ts";

export interface Card {
  id: string;
  name: string;
  icon: IconName;
  root: HTMLElement;
  /** Has it something to say? Asked at each look, before its folding. */
  wants(): boolean;
}

/**
 * The cards open among those that `want`, in order of importance. The first of all is always open (it says what to do),
 * then those already open stay; `most`: how many at once.
 */
export function openCards(want: readonly string[], open: readonly string[], first: string, most: number): string[] {
  const kept = open.filter((id) => want.includes(id)), order = most > 1 && want.includes(first) ? [first, ...kept, ...want] : [...kept, ...want];
  return [...new Set(order)].slice(0, most);
}

export class CardStack {
  readonly root = h("div", { class: "i2-fold", hidden: true });
  private open: string[] = [];
  private key = "";

  /** `cards`: the most important first. */
  constructor(private cards: Card[], private most: () => number) {}

  /** A chip of the line says this card. */
  folded(id: string): boolean {
    return this.key.split("|")[0].split(",").includes(id) && !this.open.includes(id);
  }

  update(): void {
    const want = this.cards.filter((c) => c.wants()), most = this.most();
    this.open = openCards(want.map((c) => c.id), this.open, this.cards[0].id, most);
    const key = `${want.map((c) => c.id)}|${this.open}`;
    if (key === this.key) return;
    this.key = key;
    for (const c of this.cards) c.root.classList.toggle("folded", !this.open.includes(c.id));
    const rest = want.filter((c) => !this.open.includes(c.id));
    this.root.hidden = !rest.length;
    this.root.replaceChildren(...rest.map((c) => h("button", { type: "button", dataset: { card: c.id }, attrs: { title: c.name, "aria-label": c.name }, onclick: () => this.pick(c.id) }, icon(c.icon), h("span", {}, c.name))));
  }

  /** The card asked takes the place of the last one open. */
  private pick(id: string): void {
    this.open = this.most() > 1 ? [this.cards[0].id, id] : [id];
    this.update();
  }
}
