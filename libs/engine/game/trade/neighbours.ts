/**
 * Neighbour villages: one exchange made on foot at the door, at most once per `tradeSeconds`. Every
 * `trust` trades, a newcomer comes to the camp (when a home has room).
 */
import type { Ctx } from "../ctx.ts";
import { revealed } from "../land/fog.ts";
import { placeOf, reachSpot } from "../goals/parts.ts";
import { nameOf } from "../rules/lookup.ts";
import { lacking, receive, spend } from "../goods/stock.ts";
import { dealKey, outpostSize } from "./deals.ts";
import type { Why } from "../types.ts";

export function trade(c: Ctx, id: string, deal?: string): Why | null {
  const { s, rules } = c;
  const def = rules.neighbours?.find((n) => n.id === id);
  const x = deal === undefined ? def?.exchanges[0] : def?.exchanges.find((e) => dealKey(e) === deal);
  if (!def || def.age > s.age || !x) return { code: "unknown" };
  if ((x.size ?? 1) > outpostSize(s, id)) return { code: "trade_small", vars: { n: x.size! } };
  const state = s.neighbours?.[id] ?? { trust: 0, trades: 0, nextAt: 0 };
  if (s.time < state.nextAt) return { code: "village_wait", vars: { n: Math.ceil(state.nextAt - s.time) } };
  // a trading house lets the caravans go by themselves; else the player walks there
  const house = s.placed.some((p) => p.built && rules.builds.find((b) => b.id === p.build)?.trader);
  if (house) {
    const at = placeOf(s, rules, def);
    if (!revealed(s, rules, at.x, at.y)) return { code: "in_fog" };
  } else {
    // at the village, or at the door of its trading building, which may stand a little off
    const door = c.view?.tradeAt?.(def.id);
    const near = door && s.player && Math.hypot(s.player.x - door.x, s.player.y - door.y) <= (rules.settings.findReach ?? 8);
    const no = near ? null : reachSpot(c, def);
    if (no) return no;
  }
  const miss = lacking(c, [x.want]);
  if (miss) return { code: "not_enough", vars: { item: nameOf(rules, miss.id), need: miss.need, have: miss.have } };
  spend(c, [x.want]);
  if (!receive(c, [x.give])) return { code: "bag_full" };
  const trades = state.trades + 1;
  s.neighbours = { ...s.neighbours, [id]: { ...state, trust: state.trust + 1, trades, nextAt: s.time + (rules.settings.tradeSeconds ?? 240) } };
  c.events.push({ type: "traded", id, trust: state.trust + 1 });
  if (trades % def.trust === 0) {
    if (s.arrivalAt !== null) s.arrivalAt = s.time;
    c.events.push({ type: "newcomers", id });
  }
  return null;
}
