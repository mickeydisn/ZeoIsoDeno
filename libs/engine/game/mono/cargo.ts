/** Loading and unloading of a monorail train waiting at a station: it serves its quarter only. */
import { offered, roomFor } from "../machines/beltEnds.ts";
import { isOff } from "../conf.ts";
import type { Ctx } from "../ctx.ts";
import { addTo, takeFrom } from "../goods/piles.ts";
import { buildOf } from "../rules/lookup.ts";
import { made } from "../goods/stats.ts";
import type { Placed } from "../types.ts";
import { freeFor, placeCap, takes, takesAny } from "./slots.ts";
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

/** The wagon load to unload next and the building that takes it. */
function toUnload(c: Ctx, t: MonoTrain, order: MonoOrder, stores: Placed[]) {
  if (!order.drop) return null;
  for (let i = t.cargo.length - 1; i >= 0; i--) {
    const wagon = t.cargo[i];
    if (!leaves(order, wagon.id)) continue;
    for (const p of stores) {
      const room = roomFor(c.s, c.rules, p, wagon.id);
      if (room > 0) return { i, wagon, p, room };
    }
  }
  return null;
}

/** Room for this item: what is begun, and the places free for it, never those kept for other things. */
const space = (t: MonoTrain, order: MonoOrder, item: string, cap: number): number =>
  t.cargo.reduce((n, x) => n + (x.id === item ? Math.max(0, cap - x.n) : 0), 0) + freeFor(order.take, t.wagons, t.cargo, item) * cap;

/** What to load next, and from which building. */
function toLoad(c: Ctx, t: Waiting, order: MonoOrder, stores: Placed[], cap: number) {
  if (order.take === "none") return null;
  for (const p of stores) {
    for (const have of offered(c.rules, p)) {
      if (!takes(order.take, have.id) || t.came?.includes(have.id)) continue;
      const room = Math.min(have.n, space(t, order, have.id, cap));
      if (room > 0) return { p, id: have.id, room };
    }
  }
  return null;
}

/** Moves up to `n` pieces, unloading first; returns how many moved. */
function move(c: Ctx, t: Waiting, order: MonoOrder, stores: Placed[], n: number, cap: number): number {
  const out = toUnload(c, t, order, stores);
  if (out) {
    const put = Math.min(n, out.wagon.n, out.room);
    addTo(buildOf(c.rules, out.p.build)!.role === "depot" ? out.p.store : out.p.input, out.wagon.id, put);
    out.wagon.n -= put;
    if (out.wagon.n <= 0) t.cargo.splice(out.i, 1);
    return put;
  }
  const into = toLoad(c, t, order, stores, cap);
  if (!into) return 0;
  const take = Math.min(n, into.room);
  takeFrom(into.p.store, into.id, take);
  // what a post got out counts as produced once taken away, as with a transporter
  if (buildOf(c.rules, into.p.build)?.extractor) made(c, into.id, take, into.p.id, false);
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
  const t = train as Waiting, set = c.rules.settings.mono!, cap = placeCap(set.wagonCap), stores = quarterStores(c, station);
  if (t.waited <= dt + 1e-9) {
    t.acc = 0;
    if (order.drop && takesAny(order.take)) t.came = t.cargo.map((x) => x.id).filter((id) => leaves(order, id));
    else delete t.came;
  }
  // `acc` is what may be moved now; while nothing moves it grows, and tells how long the stop has been idle
  t.acc = Math.min(t.acc + set.loadRate * dt, IDLE * set.loadRate + 1);
  const n = Math.min(Math.floor(t.acc), Math.max(1, Math.ceil(set.loadRate * dt)));
  const moved = n >= 1 ? move(c, t, order, stores, n, cap) : 0;
  if (moved) t.acc = Math.min(t.acc - moved, 1);
  const unloading = !!toUnload(c, t, order, stores);
  const full = t.cargo.length >= t.wagons * PLACES && t.cargo.every((x) => x.n >= cap);
  const ready = order.until === "time"
    ? t.waited >= (order.seconds ?? WAIT) - 1e-9
    : order.until === "full"
    ? full && !unloading
    : t.acc >= IDLE * set.loadRate - 1e-9;
  if (!ready) {
    // what should have been left and is still on board (when it takes anything, only what it came with)
    const stuck = order.drop && !unloading && t.cargo.some((x) => leaves(order, x.id) && (!takesAny(order.take) || !!t.came?.includes(x.id)));
    if (stuck) t.why = "stores_full";
    else if (order.take !== "none" && !full && !unloading && !toLoad(c, t, order, stores, cap)) t.why = "no_goods";
  }
  return ready;
}
