/// <reference lib="dom" />
/** What is stopped in the village: one card for each cause, with "Voir" (the next click goes to the next building). */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { type Alert, alertsOf } from "../../../../../../libs/web/gameUi/alerts.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { icon, picture } from "../icons.ts";
import type { Say } from "../types.ts";

export class AlertCards {
  readonly root = h("div", { class: "i2-alerts", hidden: true, attrs: { "aria-live": "polite" } });
  private key = "";
  private turn = new Map<string, number>();
  private open = false;

  constructor(private say: Say, private goTo: (id: number) => void, private send: (ids: number[]) => void) {}

  update(s: GameState, rules: Rules): void {
    const list = alertsOf(s, rules, this.say), key = JSON.stringify([this.open, list.map((a) => [a.code, a.ids, a.text])]);
    if (key === this.key) return;
    this.key = key;
    this.root.hidden = !list.length;
    const more = list.length - 1;
    this.root.replaceChildren(...(this.open ? list : list.slice(0, 1)).map((a) => this.card(a)),
      ...(more > 0 ? [h("button", { type: "button", class: "i2-more", onclick: () => (this.open = !this.open, this.update(s, rules)) }, this.open ? "Replier" : `Encore ${more}`)] : []));
  }

  private card(a: Alert): HTMLElement {
    // the cause, then how to repair it
    const [cause, repair] = a.text.split(" → ");
    const see = () => {
      const i = (this.turn.get(a.code) ?? 0) % a.ids.length;
      this.turn.set(a.code, i + 1);
      this.goTo(a.ids[i]);
    };
    return h("div", { class: `i2-alert i2-panel ${a.level}`, dataset: { code: a.code } },
      a.item ? picture(iconUrl(a.item)) : icon("warn"),
      h("div", { class: "i2-alert-text" }, h("b", {}, a.ids.length > 1 && !a.nobody ? `${cause} (${a.ids.length})` : cause), repair ? h("small", {}, `${repair[0].toUpperCase()}${repair.slice(1)}`) : null),
      a.nobody ? h("button", { type: "button", class: "i2-btn small", onclick: () => this.send(a.ids) }, "Envoyer") : null,
      h("button", { type: "button", class: "i2-btn small", dataset: { see: a.code }, onclick: see }, "Voir"));
  }
}
