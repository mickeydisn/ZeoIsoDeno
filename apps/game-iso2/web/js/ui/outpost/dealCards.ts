/// <reference lib="dom" />
/** The cards of the exchanges of an outpost, the same in its window and in the tab of the trading post. */
import { count } from "@iso-engine/game/goods/inventory.ts";
import { amountOf } from "@iso-engine/game/goods/piles.ts";
import { builtOf } from "@iso-engine/game/kinds.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { dealKey } from "@iso-engine/game/trade/deals.ts";
import type { DealView, OutpostView } from "@iso-engine/game/trade/types.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { SIZES, tradeWhy } from "../../../../../../libs/web/gameUi/build/tradeText.ts";
import { square } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, bareButton, button, cols, row, toggle } from "../../../../../../libs/web/gameUi/kit/pieces.ts";

/** One number of an exchange, set in the small panel of the limits (limitEdit.ts). */
export interface DealLimit {
  anchor: HTMLElement;
  item: string;
  own: { name: string; limit: number | null; value: number; said: string; set(n: number | null): void };
}

export interface DealHost {
  s: GameState;
  rules: Rules;
  act(a: Action): void;
  limit(of: DealLimit): void;
  redraw(): void;
}

/** The exchange whose limits are shown although it is off. */
let picked = "";

/** An exchange that waits for a larger outpost, in words. */
export const later = (d: DealView): HTMLElement => h("small", { class: "dim" }, `Quand l’avant-poste sera ${SIZES[d.size - 1].toLowerCase()}`);

export const atDoor = (v: DealHost, o: OutpostView): boolean =>
  !!v.s.player && Math.hypot(v.s.player.x - o.at.x, v.s.player.y - o.at.y) <= (v.rules.settings.findReach ?? 8);

/** What the bag and the reserves can pay with, as the engine counts it. */
export const stocked = ({ s, rules }: DealHost) => (item: string): number =>
  builtOf(s, rules, "depot").reduce((n, p) => n + Math.max(0, amountOf(p.store, item) - (p.conf?.keep?.[item] ?? 0)), count(s.inventory, item));

const good = (v: DealHost, id: string, n: number, off = false): HTMLElement => square({ id, title: `${n} ${nameOf(v.rules, id)}`, n, cls: off ? "off" : "" });

/** Given, then received. */
export const swap = (v: DealHost, d: DealView): HTMLElement =>
  row(good(v, d.want.id, d.want.n, !d.open), h("span", { class: "ui-arrow" }, "→"), good(v, d.give.id, d.give.n, !d.open));

/** One exchange made at the door, from the bag: the amounts of the rules, whatever the size. Null: not at the door. */
export function hereButton(v: DealHost, o: OutpostView, d: DealView): HTMLElement | null {
  const x = v.rules.neighbours?.find((n) => n.id === o.id)?.exchanges.find((e) => dealKey(e) === d.key);
  if (!x || !d.open || !atDoor(v, o)) return null;
  const wait = Math.ceil((v.s.neighbours?.[o.id]?.nextAt ?? 0) - v.s.time);
  return button({
    text: `Échanger sur place (${x.want.n} → ${x.give.n})`, mini: true, off: wait > 0 && tradeWhy({ code: "village_wait", vars: { n: wait } }),
    title: `${x.want.n} ${nameOf(v.rules, x.want.id)} contre ${x.give.n} ${nameOf(v.rules, x.give.id)}`,
    data: { deal: `${o.id}:${d.key}:here`, focus: `${o.id}:${d.key}:here` },
    press: () => v.act({ type: "trade", id: o.id, deal: d.key }),
  });
}

function bound(v: DealHost, o: OutpostView, d: DealView, which: "keep" | "limit"): HTMLElement {
  const item = which === "keep" ? d.want.id : d.give.id, name = which === "keep" ? "En garder" : "Au plus";
  const mark = `${o.id}:${d.key}:${which}`, set = v.s.neighbours?.[o.id]?.deals?.[d.key]?.[which];
  return row(
    square({
      id: item, title: `${name} : ${d[which]} ${nameOf(v.rules, item)}`, n: d[which], data: { deal: mark, focus: mark },
      press: (e) => v.limit({
        anchor: e.currentTarget as HTMLElement, item,
        own: {
          name, limit: set ?? null, value: d[which],
          said: which === "keep" ? "Toujours laissé en réserve." : "On n’en reçoit pas au-delà.",
          set: (n) => v.act({ type: "setDeal", village: o.id, deal: d.key, [which]: n }),
        },
      }),
    }),
    h("div", {}, h("small", {}, name), h("br", {}), h("small", { class: "dim" }, `réserve ${which === "keep" ? d.haveWant : d.haveGive}`)),
  );
}

/** One line: gives → receives, its switch at the right. The limits come when it is on, or picked by its goods. */
function card(v: DealHost, o: OutpostView, d: DealView): HTMLElement {
  const mark = `${o.id}:${d.key}:on`, id = `${o.id}:${d.key}`;
  const label = `${nameOf(v.rules, d.want.id)} contre ${nameOf(v.rules, d.give.id)}`;
  const goods = d.open
    ? bareButton({ class: "ui-pick", title: `${label} : voir les limites`, dataset: { deal: `${id}:pick`, focus: `${id}:pick` }, onclick: () => (picked = picked === id ? "" : id, v.redraw()) }, swap(v, d))
    : swap(v, d);
  return h("div", { class: "ui-well ui-stack", dataset: { part: `deal:${id}` } },
    apart(goods, d.open ? toggle(d.on, label, () => v.act({ type: "setDeal", village: o.id, deal: d.key, on: !d.on }), { deal: mark, focus: mark }) : later(d)),
    d.open && (d.on || picked === id) ? cols(2, bound(v, o, d, "keep"), bound(v, o, d, "limit")) : null,
    d.open && d.on && d.why ? h("small", { class: "gold" }, tradeWhy(d.why)) : null,
    hereButton(v, o, d));
}

export const dealCards = (v: DealHost, o: OutpostView): HTMLElement[] => o.deals.map((d) => card(v, o, d));
