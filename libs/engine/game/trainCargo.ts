/** Loading, unloading and coal of a train stopped at a station: it serves the buildings close to it. */
import { offered, roomFor } from "./beltEnds.ts";
import { isOff } from "./conf.ts";
import type { Ctx } from "./ctx.ts";
import { buildOf } from "./rules.ts";
import { fromReserves } from "./stock.ts";
import { addTo, takeFrom } from "./piles.ts";
import type { Station, Train } from "./trainTypes.ts";
import type { Placed } from "./types.ts";

/** How far a station reaches, in tiles. */
export const STATION_REACH = 4;
/** Pieces a wagon holds. */
export const WAGON_CAP = 20;
/** Pieces moved a second at a station. */
export const LOAD_PER_SEC = 4;
/** Coal a locomotive holds. */
export const COAL_TANK = 10;

const near = (c: Ctx, st: Station): Placed[] =>
  c.s.placed.filter((p) => p.built && !isOff(p) && p.cells.some((k) => Math.max(Math.abs(k.x - st.x), Math.abs(k.y - st.y)) <= STATION_REACH));

export const loaded = (t: Train) => t.cargo.reduce((n, x) => n + x.n, 0);
export const isFull = (t: Train) => t.cargo.length === t.wagons && t.cargo.every((x) => x.n >= WAGON_CAP);

/** Room of the wagons for this item. */
function space(t: Train, item: string): number {
  const own = t.cargo.filter((x) => x.id === item).reduce((n, x) => n + WAGON_CAP - x.n, 0);
  return own + (t.wagons - t.cargo.length) * WAGON_CAP;
}

function load(c: Ctx, t: Train, st: Station, n: number): number {
  for (const p of near(c, st)) {
    for (const have of offered(c.rules, p)) {
      const take = Math.min(n, have.n, space(t, have.id));
      if (take <= 0) continue;
      takeFrom(p.store, have.id, take);
      let left = take;
      while (left > 0) {
        let w = t.cargo.find((x) => x.id === have.id && x.n < WAGON_CAP);
        if (!w) t.cargo.push(w = { id: have.id, n: 0 });
        const put = Math.min(left, WAGON_CAP - w.n);
        w.n += put;
        left -= put;
      }
      return take;
    }
  }
  return 0;
}

function unload(c: Ctx, t: Train, st: Station, n: number): number {
  for (let i = t.cargo.length - 1; i >= 0; i--) {
    const w = t.cargo[i];
    for (const p of near(c, st)) {
      const put = Math.min(n, w.n, roomFor(c.s, c.rules, p, w.id));
      if (put <= 0) continue;
      addTo(buildOf(c.rules, p.build)!.role === "depot" ? p.store : p.input, w.id, put);
      w.n -= put;
      if (w.n <= 0) t.cargo.splice(i, 1);
      return put;
    }
  }
  return 0;
}

/** One step at a stop. */
export function serve(c: Ctx, t: Train, st: Station, until: string, dt: number): void {
  const need = t.electric ? 0 : Math.floor(COAL_TANK - t.coal);
  if (need > 0) t.coal += fromReserves(c, "coal", need);
  if (until === "time") return;
  t.acc = Math.min(t.acc + LOAD_PER_SEC * dt, LOAD_PER_SEC);
  const n = Math.floor(t.acc);
  if (n < 1) return;
  const moved = until === "full" ? load(c, t, st, n) : unload(c, t, st, n);
  t.acc -= moved;
  // it waits at the platform: the player is told what for
  if (!moved && until === "full" && !isFull(t)) t.why = "no_goods";
  if (!moved && until === "empty" && loaded(t)) t.why = "stores_full";
}
