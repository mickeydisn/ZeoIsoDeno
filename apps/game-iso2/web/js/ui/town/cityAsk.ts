/// <reference lib="dom" />
/** "La ville demande": the goods the town asks for, what it gives back, yes or no. In "À faire" and in "Résumé". */
import { count } from "@iso-engine/game/goods/inventory.ts";
import { orderNow } from "@iso-engine/game/towns/cityOrders.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { button, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { itemName } from "./common.ts";

export function cityAsk(s: GameState) {
  const o = orderNow(s.city?.order);
  return o ? { want: o.want, give: o.give, have: count(s.inventory, o.want.id) } : null;
}

export function cityAskRow(rules: Rules, o: NonNullable<ReturnType<typeof cityAsk>>, answer: (yes: boolean) => void): HTMLElement {
  const want = itemName(rules, o.want.id), got = itemName(rules, o.give.id), short = o.have < o.want.n;
  return h("div", { class: "ui-stack city-ask", dataset: { part: "city" } },
    h("small", {}, "La ville demande"),
    row(
      squares([square({ id: o.want.id, title: `${want} : ${o.have} sur ${o.want.n}`, n: `${o.have}/${o.want.n}`, cls: short ? "short" : "" })], { across: "line" }),
      h("span", { class: "dim" }, "donne"),
      squares([square({ id: o.give.id, title: `${o.give.n} ${got}`, n: o.give.n })], { across: "line" }),
      button({ text: "Donner", kind: "go", mini: true, off: short && `il manque ${o.want.n - o.have} ${want}`, data: { k: "give" }, press: () => answer(true) }),
      button({ text: "Non", mini: true, data: { k: "refuse" }, press: () => answer(false) })));
}
