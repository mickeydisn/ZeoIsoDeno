/// <reference lib="dom" />
/** Under the speeds: how many people the village has, and how many do not work. A click opens them in the town window. */
import { h } from "../../../../../../libs/web/dom.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { peopleLine } from "./stockModel.ts";
import { bareButton } from "../../../../../../libs/web/gameUi/kit/pieces.ts";

export class PeopleCard {
  private shown = "";
  private total = h("span", { class: "ui-grow" });
  private idle = h("small", {});
  readonly root: HTMLButtonElement;

  constructor(open: () => void) {
    this.root = bareButton({ class: "day-line", title: "Voir les habitants", onclick: open }, icon("people"), this.total, this.idle);
  }

  update(s: GameState): void {
    const line = peopleLine(s), key = `${line.total}|${line.idle}`;
    if (key === this.shown) return;
    this.shown = key;
    this.total.textContent = line.total;
    this.idle.textContent = line.idle;
    this.idle.className = line.free ? "gold" : "";
    this.idle.title = line.free ? "Sans travail" : "";
  }
}
