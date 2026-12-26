/// <reference lib="dom" />
/**
 * The goal the player pins on the screen (click a line of the production panel): one item, what is
 * in stock and the number aimed at. Click the chip: a bigger number. Right click: unpin.
 */
import { h } from "../dom.ts";
import { iconUrl } from "../itemIcons.ts";

export const GOALS = [20, 50, 100, 200, 500, 1000, 5000];

/** The first goal above `have` (and above the current one when the player asks for more). */
export function nextGoal(have: number, now = 0): number {
  return GOALS.find((g) => g > have && g > now) ?? GOALS.find((g) => g > have) ?? GOALS[GOALS.length - 1];
}

export class PinnedGoal {
  readonly root = h("button", { type: "button", class: "jeu-pinned", hidden: true, title: "Clic : viser plus haut · Clic droit : retirer" });
  private item = "";
  private name = "";
  private goal = 0;
  private have = 0;
  private shown = "";

  constructor() {
    this.root.addEventListener("click", () => {
      this.goal = nextGoal(this.have, this.goal);
      this.draw();
    });
    this.root.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      this.item = "";
      this.draw();
    });
  }

  /** Pins an item; the same one again takes it off. */
  pin(item: string, name: string, have: number): void {
    this.item = item === this.item ? "" : item;
    this.name = name;
    this.have = have;
    this.goal = nextGoal(have);
    this.draw();
  }

  /** The stock now (`stockOf` gives it: bag and reserves). */
  update(stockOf: (item: string) => number): void {
    if (!this.item) return;
    this.have = stockOf(this.item);
    this.draw();
  }

  private draw(): void {
    this.root.hidden = !this.item;
    const text = this.item ? `${this.name} : ${this.have} / ${this.goal}${this.have >= this.goal ? " · atteint" : ""}` : "";
    if (this.item + text === this.shown) return;
    this.shown = this.item + text;
    if (this.item) this.root.replaceChildren(h("i", { style: { "background-image": `url(${iconUrl(this.item)})` } }), h("span", {}, text));
  }
}
