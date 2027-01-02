/// <reference lib="dom" />
/** What the bag is making: a square for each craft, the first one fills; a click cancels it. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { square } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { bar } from "../../../../../../libs/web/gameUi/kit/pieces.ts";

export class CraftQueue {
  readonly root = h("div", { class: "queue ui-box", hidden: true });
  private key = "";
  private fill: HTMLElement | null = null;

  constructor(private rules: Rules, private cancel: (index: number) => void) {}

  update(s: GameState): void {
    const recipeOf = (id: string) => this.rules.recipes.find((x) => x.id === id), key = JSON.stringify(s.queue.map((j) => j.recipe));
    if (key !== this.key) {
      this.key = key;
      this.root.hidden = !s.queue.length;
      const run = bar(0, "Fabrication", "gold");
      this.fill = run.firstElementChild as HTMLElement;
      this.root.replaceChildren(h("div", { class: "ui-goods line" }, ...s.queue.map((j, i) => {
        const r = recipeOf(j.recipe);
        return square({ id: r?.out.id ?? j.recipe, title: `Annuler : ${r?.name ?? j.recipe}`, data: { cancel: String(i) }, press: () => this.cancel(i) });
      })), run);
    }
    const first = s.queue[0], r = first && recipeOf(first.recipe);
    if (r && this.fill) this.fill.style.width = `${Math.min(100, (100 * first.t) / r.seconds)}%`;
  }
}
