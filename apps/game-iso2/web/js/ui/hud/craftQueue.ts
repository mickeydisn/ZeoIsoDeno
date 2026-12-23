/// <reference lib="dom" />
/** What the bag is making: one picture for each craft, the first one fills; a click cancels it. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { icon, picture } from "../icons.ts";

export class CraftQueue {
  readonly root = h("div", { class: "i2-queue i2-panel", hidden: true });
  private key = "";

  constructor(private rules: Rules, private cancel: (index: number) => void) {}

  update(s: GameState): void {
    const key = JSON.stringify(s.queue.map((j) => [j.recipe, (j as { n?: number }).n]));
    if (key !== this.key) {
      this.key = key;
      this.root.hidden = !s.queue.length;
      this.root.replaceChildren(...s.queue.map((j, i) => {
        const r = this.rules.recipes.find((x) => x.id === j.recipe);
        return h("button", { type: "button", class: "i2-job", dataset: { cancel: String(i) }, attrs: { title: `Annuler : ${r?.name ?? j.recipe}` }, onclick: () => this.cancel(i) },
          picture(iconUrl(r?.out.id ?? j.recipe)), h("span", { class: "i2-bar" }, h("i", {})), icon("close"));
      }));
    }
    const first = s.queue[0], r = first && this.rules.recipes.find((x) => x.id === first.recipe), fill = this.root.querySelector<HTMLElement>(".i2-bar i");
    if (r && fill) fill.style.width = `${Math.min(100, (100 * first.t) / r.seconds)}%`;
  }
}
