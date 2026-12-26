/// <reference lib="dom" />
/** Under the day: how many people the village has, and how many do not work. A click opens them in the town window. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { icon } from "../icons.ts";
import { peopleLine } from "./stockModel.ts";

export class PeopleCard {
  private shown = "";
  private total = h("b", {});
  private idle = h("span", { class: "i2-village-idle" });
  readonly root: HTMLButtonElement;

  constructor(open: () => void) {
    this.root = h("button", { type: "button", class: "i2-village i2-panel", title: "Voir les habitants", onclick: open }, icon("people"), h("span", {}, this.total, this.idle));
  }

  update(s: GameState): void {
    const line = peopleLine(s), key = `${line.total}|${line.idle}`;
    if (key === this.shown) return;
    this.shown = key;
    this.total.textContent = line.total;
    this.idle.textContent = line.idle;
    this.idle.className = `i2-village-idle${line.free ? " some" : ""}`;
  }
}
