/** The orders of the city: now and then it asks for one thing. A reward, never a must. Pure. */
import { Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { add, count, remove } from "../goods/inventory.ts";
import { CITY_ORDERS, ORDER_EVERY, ORDER_EVERY_CAPITAL, ORDER_RANK, RANKS } from "./cityRules.ts";

/** The order the city asks now, or nothing. */
export const orderNow = (order: number | undefined) => order === undefined ? undefined : CITY_ORDERS[order];

/** A new order when its time has come: the next one of the list that this age can make. */
export function stepCityOrder(c: Ctx) {
  const { s, rules } = c, city = s.city!;
  if (city.order !== undefined || city.rank < ORDER_RANK || s.time < city.next) return;
  const known = new Set(rules.items.map((i) => i.id));
  const open = CITY_ORDERS.map((_, i) => i).filter((i) => CITY_ORDERS[i].age <= s.age && known.has(CITY_ORDERS[i].want.id) && known.has(CITY_ORDERS[i].give.id));
  if (open.length) city.order = open[city.done % open.length];
}

/** The player gives what was asked (from the bag), or says no. Both bring the next order later. */
export function answerCity(c: Ctx, give: boolean) {
  const { s, rules } = c, o = orderNow(s.city?.order);
  if (!s.city || !o) throw new Refusal("unknown");
  if (give) {
    if (count(s.inventory, o.want.id) < o.want.n) throw new Refusal("unknown");
    const left = remove(s.inventory, o.want.id, o.want.n)!;
    const got = add(left, rules.items, o.give.id, o.give.n);
    if (got.left > 0) throw new Refusal("bag_full");
    s.inventory = got.inv;
    c.events.push({ type: "gain", item: o.give.id, n: o.give.n });
  }
  const { order: _, ...city } = s.city;
  s.city = { ...city, done: city.done + 1, know: city.know + (give ? o.know : 0), next: s.time + (city.rank >= RANKS.length - 1 ? ORDER_EVERY_CAPITAL : ORDER_EVERY) };
}
