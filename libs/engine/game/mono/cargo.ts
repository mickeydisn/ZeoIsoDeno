/** Loading and unloading of a monorail train waiting at a station: of its quarter only, or of the dock of an outpost. */
import { offered, roomFor } from "../machines/beltEnds.ts";
import { isOff } from "../conf.ts";
import type { Ctx } from "../ctx.ts";
import { addTo, takeFrom } from "../goods/piles.ts";
import { buildOf } from "../rules/lookup.ts";
import { made } from "../goods/stats.ts";
import { dockStop, trainWants } from "../trade/dock.ts";
import type { Placed, Stack } from "../types.ts";
import { placeCap, space, takes, takesAny } from "./slots.ts";
import { type MonoOrder, type MonoStation, type MonoTrain, PLACES } from "./types.ts";

/** Seconds with nothing moved after which the work is done; the wait of "time" when the order gives none. */
const IDLE = 2, WAIT = 10;

/** `came`: what the train brought to this stop, when it unloads and takes anything: that is not loaded again. */
type Waiting = MonoTrain & { came?: string[] };

/** The quarter of the station and its parts, built and working. */
export const quarterStores = (c: Ctx, station: MonoStation): Placed[] =>
  c.s.placed.filter((p) => (p.id === station.of || p.part?.of === station.of) && p.built && !isOff(p));

/** Is it left at this station? Never what `take` names one by one. */
const leaves = (order: MonoOrder, item: string) => !Array.isArray(order.take) || !order.take.includes(item);

/** What a train deals with at a stop: a quarter, or the dock of an outpost (trade/dock.ts). */
export interface Stop {
  /** The wagon load to leave next, how much of it fits, and how to put it there. */
  out(): { i: number; wagon: Stack; room: number; put(n: number): void } | null;
  /** What to load next, how much of it, and how to take it. */
  in(): { id: string; room: number; take(n: number): void } | null;
  /** What it does not want stays aboard: not a fault. */
  picks?: true;
}

function quarterStop(c: Ctx, t: Waiting, station: MonoStation, order: MonoOrder, cap: number): Stop {
  const stores = quarterStores(c, station), village = c.s.mono?.lines.find((l) => l.id === t.line)?.trade;
  return {
    out() {
      if (!order.drop) return null;
      for (let i = t.cargo.length - 1; i >= 0; i--) {
        const wagon = t.cargo[i];
        if (!leaves(order, wagon.id)) continue;
        for (const p of stores) {
          const room = roomFor(c.s, c.rules, p, wagon.id);
          if (room > 0) return { i, wagon, room, put: (n) => addTo(buildOf(c.rules, p.build)!.role === "depot" ? p.store : p.input, wagon.id, n) };
        }
      }
      return null;
    },
    in() {
      if (order.take === "none") return null;
      for (const p of stores) {
        for (const have of offered(c.rules, p)) {
          if (!takes(order.take, have.id) || t.came?.includes(have.id)) continue;
          // on a trade line: only what the village will take
          const most = village === undefined ? have.n : Math.min(have.n, trainWants(c, village, have.id, stores));
          const room = Math.min(most, space(t, order, have.id, cap));
          if (room <= 0) continue;
          return {
            id: have.id,
            room,
            take(n) {
              takeFrom(p.store, have.id, n);
              // what a post got out counts as produced once taken away, as with a transporter
              if (buildOf(c.rules, p.build)?.extractor) made(c, have.id, n, p.id, false);
            },
          };
        }
      }
      return null;
    },
  };
}

/** Moves up to `n` pieces, unloading first; returns how many moved. */
function move(t: Waiting, at: Stop, n: number, cap: number): number {
  const out = at.out();
  if (out) {
    const put = Math.min(n, out.wagon.n, out.room);
    out.wagon.n -= put;
    if (out.wagon.n <= 0) t.cargo.splice(out.i, 1);
    out.put(put);
    return put;
  }
  const into = at.in();
  if (!into) return 0;
  const take = Math.min(n, into.room);
  into.take(take);
  for (let left = take; left > 0;) {
    let wagon = t.cargo.find((x) => x.id === into.id && x.n < cap);
    if (!wagon) t.cargo.push(wagon = { id: into.id, n: 0 });
    const put = Math.min(left, cap - wagon.n);
    wagon.n += put;
    left -= put;
  }
  return take;
}

/** One step at a stop (`train.waited` already counts it). True: the train may leave. */
export function serveMono(c: Ctx, train: MonoTrain, station: MonoStation, order: MonoOrder, dt: number): boolean {
  const t = train as Waiting, set = c.rules.settings.mono!, cap = placeCap(set.wagonCap);
  const at = station.village === undefined ? quarterStop(c, t, station, order, cap) : dockStop(c, t, station.village, order, cap);
  if (t.waited <= dt + 1e-9) {
    t.acc = 0;
    if (order.drop && takesAny(order.take)) t.came = t.cargo.map((x) => x.id).filter((id) => leaves(order, id));
    else delete t.came;
  }
  // `acc` is what may be moved now; while nothing moves it grows, and tells how long the stop has been idle
  t.acc = Math.min(t.acc + set.loadRate * dt, IDLE * set.loadRate + 1);
  const n = Math.min(Math.floor(t.acc), Math.max(1, Math.ceil(set.loadRate * dt)));
  const moved = n >= 1 ? move(t, at, n, cap) : 0;
  if (moved) t.acc = Math.min(t.acc - moved, 1);
  const unloading = !!at.out();
  const full = t.cargo.length >= t.wagons * PLACES && t.cargo.every((x) => x.n >= cap);
  const ready = order.until === "time"
    ? t.waited >= (order.seconds ?? WAIT) - 1e-9
    : order.until === "full"
    ? full && !unloading
    : t.acc >= IDLE * set.loadRate - 1e-9;
  if (!ready) {
    // what should have been left and is still on board (when it takes anything, only what it came with)
    const stuck = !at.picks && order.drop && !unloading && t.cargo.some((x) => leaves(order, x.id) && (!takesAny(order.take) || !!t.came?.includes(x.id)));
    if (stuck) t.why = "stores_full";
    else if (order.take !== "none" && !full && !unloading && !at.in()) t.why = "no_goods";
  }
  return ready;
}
