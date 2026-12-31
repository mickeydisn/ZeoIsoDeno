/**
 * The dock of an outpost served by trains: what a train leaves there is turned into what the village gives, by whole
 * exchanges, and waits for it (`NeighbourState.dock`). What the trains of the line load in town. Pure.
 */
import type { Ctx } from "../ctx.ts";
import { addTo, amountIn, amountOf, takeFrom } from "../goods/piles.ts";
import { traded, used } from "../goods/stats.ts";
import type { Stop } from "../mono/cargo.ts";
import { space } from "../mono/slots.ts";
import type { MonoOrder, MonoTrain } from "../mono/types.ts";
import { PLACES } from "../mono/types.ts";
import { coming, held, linkedStores, onDeals, onTheWay, whole } from "./deals.ts";
import { roomFor } from "../machines/beltEnds.ts";
import type { GameState, Placed, Stack } from "../types.ts";
import type { NeighbourState } from "../types/world.ts";

function patch(s: GameState, village: string, set: Partial<NeighbourState>): void {
  s.neighbours = { ...s.neighbours, [village]: { ...(s.neighbours?.[village] ?? { trust: 0, trades: 0, nextAt: 0 }), ...set } };
}

const dockOf = (s: GameState, village: string): Stack[] => (s.neighbours?.[village]?.dock ?? []).map((x) => ({ ...x }));

/** As many whole exchanges as the dock can pay and the limits leave room for. */
function swap(c: Ctx, village: string): void {
  for (const d of onDeals(c.s, c.rules, village)) {
    const dock = dockOf(c.s, village), room = d.limit - amountIn(linkedStores(c, null), d.give.id) - coming(c.s, c.rules, d.give.id);
    const n = Math.min(Math.floor(amountOf(dock, d.want.id) / d.want.n), whole(room / d.give.n)), got = whole(n * d.give.n);
    if (n <= 0) continue;
    takeFrom(dock, d.want.id, n * d.want.n);
    addTo(dock, d.give.id, got);
    patch(c.s, village, { dock });
    used(c, d.want.id, n * d.want.n);
    traded(c, d.give.id, got);
  }
}

/** A train at the station of the outpost: the merchants stay home from now on. */
export function dockStop(c: Ctx, t: MonoTrain, village: string, order: MonoOrder, cap: number): Stop {
  patch(c.s, village, { rail: c.s.time });
  swap(c, village);
  const deals = onDeals(c.s, c.rules, village);
  return {
    picks: true,
    out() {
      if (!order.drop) return null;
      for (let i = t.cargo.length - 1; i >= 0; i--) {
        const wagon = t.cargo[i];
        if (!deals.some((d) => d.want.id === wagon.id)) continue;
        return {
          i,
          wagon,
          room: wagon.n,
          put(n) {
            const dock = dockOf(c.s, village);
            addTo(dock, wagon.id, n);
            patch(c.s, village, { dock });
            swap(c, village);
          },
        };
      }
      return null;
    },
    in() {
      if (order.take === "none") return null;
      const gives = new Set(c.rules.neighbours?.find((v) => v.id === village)?.exchanges.map((x) => x.give.id));
      for (const have of dockOf(c.s, village)) {
        if (!gives.has(have.id)) continue;
        const room = Math.min(have.n, space(t, order, have.id, cap));
        if (room <= 0) continue;
        return {
          id: have.id,
          room,
          take(n) {
            const dock = dockOf(c.s, village);
            takeFrom(dock, have.id, n);
            patch(c.s, village, { dock });
          },
        };
      }
      return null;
    },
  };
}

/**
 * Pieces of `item` a train of the line may load in town: above what is kept, no more than the village will take, and
 * only for what finds room at its stop (`home`): a train that comes back with anything else could never unload it.
 */
export function trainWants(c: Ctx, village: string, item: string, home: readonly Placed[]): number {
  const stores = linkedStores(c, null);
  let most = 0, keep = Infinity;
  for (const d of onDeals(c.s, c.rules, village)) {
    if (d.want.id !== item || !home.some((p) => roomFor(c.s, c.rules, p, d.give.id) > 0)) continue;
    const room = d.limit - amountIn(stores, d.give.id) - coming(c.s, c.rules, d.give.id);
    most += Math.max(0, whole(room / d.give.n)) * d.want.n;
    keep = Math.min(keep, d.keep);
  }
  return most ? Math.max(0, Math.min(most - onTheWay(c.s, village, item), amountIn(stores, item) - held(stores, item) - keep)) : 0;
}

/** What the trains of the line load in town: the goods of the exchanges that are on. */
export function tradeTake(c: Ctx, village: string): MonoOrder["take"] {
  const most = PLACES * (c.rules.settings.mono?.maxWagons ?? 0), ids = [...new Set(onDeals(c.s, c.rules, village).map((d) => d.want.id))].slice(0, most);
  return ids.length ? ids : "none";
}

/** An exchange was switched: the stops in town of its line follow. */
export function followDeals(c: Ctx, village: string): void {
  const mono = c.s.mono;
  if (!mono?.lines.some((l) => l.trade === village)) return;
  const take = tradeTake(c, village), town = (o: MonoOrder) => mono.stations.some((x) => x.id === o.station && x.village === undefined);
  c.s.mono = { ...mono, lines: mono.lines.map((l) => (l.trade === village ? { ...l, orders: l.orders.map((o) => (town(o) ? { ...o, take } : o)) } : l)) };
}
