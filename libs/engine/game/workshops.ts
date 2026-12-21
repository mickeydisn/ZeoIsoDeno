/**
 * The workshops at work. A workshop turns its inputs into its outputs while a citizen is at it:
 *
 *   idle -> (every input there, room in the output) -> a batch runs for `seconds` -> outputs
 *
 * The inputs are used when the batch starts, the outputs appear when it ends. The leftover time of
 * a step starts the next batch at once, so the pace does not depend on the size of the steps.
 * `workshopWhy` says in a code of the rules' texts why a workshop stands still (nobody, no path,
 * no carrier, nothing to work on, output full), or null when it works.
 */
import type { Ctx } from "./ctx.ts";
import { route } from "./graph.ts";
import { buildOf } from "./rules.ts";
import { made, used } from "./stats.ts";
import { accepts, crewFactor, isOff } from "./conf.ts";
import { addTo, amountOf, boostOf, depotRoom, fedFactor, fullWhy, routeBetween, stockTotal, why } from "./walking.ts";
import type { BuildDef, GameState, Placed, Point, Rules, WorkshopDef, Why } from "./types.ts";

/** The by-products: the outputs after the first one, when the workshop gives them their own heap (`byCap`). */
const byProducts = (w: WorkshopDef) => (w.byCap === undefined ? [] : w.out.slice(1));

/** The by-product whose heap has no room for one more batch, or null. */
export const fullByProduct = (p: Placed, w: WorkshopDef): string | null =>
  byProducts(w).find((o) => amountOf(p.store, o.id) + o.n > w.byCap!)?.id ?? null;

/** Does the output stock (without the by-products) have room for one more batch? */
function mainRoom(p: Placed, w: WorkshopDef): boolean {
  const by = byProducts(w);
  const main = by.length ? w.out.slice(0, 1) : w.out;
  const held = stockTotal(p) - by.reduce((n, o) => n + amountOf(p.store, o.id), 0);
  return held + main.reduce((n, o) => n + o.n, 0) <= w.outCap;
}

/** Is there room for one more batch, the by-products included? */
export const outputRoom = (p: Placed, w: WorkshopDef) => mainRoom(p, w) && fullByProduct(p, w) === null;

/** The first input the workshop lacks for a batch, or null when it has them all. */
export function missingInput(p: Placed, w: WorkshopDef): string | null {
  for (const need of w.in) if (amountOf(p.input, need.id) < need.n) return need.id;
  return null;
}

/** How many people work at the building now (at their place, not on their way). */
export const workingCount = (s: GameState, p: Placed): number => s.citizens.filter((z) => z.job === p.id && z.phase === "work").length;

/** A workshop (or school) that is built and has someone at work. */
export function isWorking(s: GameState, p: Placed): boolean {
  return workingCount(s, p) > 0;
}

/** The pieces of `item` that the reserves linked to the workshop `p` hold. */
function linkedStock(c: Ctx, p: Placed, item: string): number {
  let n = 0;
  for (const d of c.s.placed) {
    if (!d.built || buildOf(c.rules, d.build)?.role !== "depot" || !routeBetween(c, p.id, d.id)) continue;
    n += amountOf(d.store, item);
  }
  return n;
}

/** The workshops make what they can during `dt` seconds. */
export function stepWorkshops(c: Ctx, dt: number) {
  for (const p of c.s.placed) {
    if (!p.built) continue;
    const w = buildOf(c.rules, p.build)?.workshop;
    if (!w || isOff(p) || !isWorking(c.s, p)) continue;
    // "stop at": it stops when the linked reserves hold enough of its product, and starts again 10 % lower
    const stopAt = p.conf?.stopAt;
    if (stopAt !== undefined) {
      const total = linkedStock(c, p, w.out[0].id);
      if (p.enough ? total <= Math.floor(stopAt * 0.9) : total >= stopAt) {
        if (p.enough) delete p.enough;
        else p.enough = true;
      }
    } else if (p.enough) delete p.enough;
    // a fed village and a water wheel near make the batch go faster
    const k = fedFactor(c.s, c.rules) * (1 + boostOf(c.s, c.rules, p)) * crewFactor(workingCount(c.s, p));
    let left = dt;
    for (let guard = 0; guard < 50 && left > 1e-9; guard++) {
      if (p.cycle === undefined) {
        if (p.enough) break; // enough in the reserves: no new batch (the one that runs is finished)
        // start a batch: everything must be there, and room for the result
        if (missingInput(p, w) !== null || !outputRoom(p, w)) break;
        for (const need of w.in) {
          p.input = p.input.map((x) => x.id === need.id ? { id: x.id, n: x.n - need.n } : x).filter((x) => x.n > 0);
          used(c, need.id, need.n, p.id);
        }
        p.cycle = 0;
      }
      const use = Math.min(left * k, w.seconds - p.cycle);
      p.cycle += use;
      left -= use / k;
      if (p.cycle < w.seconds - 1e-9) break;
      delete p.cycle;
      for (const out of w.out) {
        addTo(p.store, out.id, out.n);
        made(c, out.id, out.n, p.id);
        c.events.push({ type: "workshopMade", id: p.id, item: out.id, n: out.n });
      }
    }
  }
}

/** The reserves (built depots) a path links to the building `id`. */
function linkedDepots(s: GameState, rules: Rules, id: number, routeOf: RouteFn): Placed[] {
  return s.placed.filter((d) => d.built && buildOf(rules, d.build)?.role === "depot" && routeOf(s, id, d.id));
}

type RouteFn = (s: GameState, a: number, b: number) => Point[] | null;

/**
 * Why a workshop does not work now, or null when it works (or is about to: its worker is on the way).
 * Same order as a person would look: someone to work, room for the output, then the inputs
 * (a path to a reserve, a relay, carriers, then the stock itself).
 */
export function workshopWhy(s: GameState, rules: Rules, p: Placed, routeOf: RouteFn = route): Why | null {
  const def: BuildDef | undefined = buildOf(rules, p.build);
  const w = def?.workshop;
  if (!def || !w) return null;
  if (isOff(p)) return why("switched_off");
  const worker = s.citizens.find((z) => z.job === p.id && z.phase === "work") ?? s.citizens.find((z) => z.job === p.id);
  if (!worker) {
    // the first citizen without a job tells why (no path to a hut...), else nobody lives here yet
    const idle = s.citizens.find((z) => z.job === null && z.why);
    return idle?.why ?? why("no_citizen");
  }
  if (worker.phase !== "work") return null; // on its way
  if (p.cycle !== undefined) return null; // a batch is running
  if (p.enough) return why("enough_stock");
  if (!outputRoom(p, w)) {
    // full: because no linked reserve takes what it makes, or only because the carriers are late
    const linked = s.placed.filter((d) => d.built && buildOf(rules, d.build)?.role === "depot" && routeOf(s, p.id, d.id));
    // what stops it: the full by-product if that is the cause, else anything that waits there
    const by = mainRoom(p, w) ? fullByProduct(p, w) : null;
    const waiting = by === null ? p.store : p.store.filter((st) => st.id === by);
    if (linked.length && waiting.every((st) => !linked.some((d) => accepts(d, st.id)))) return why("nowhere_to_store");
    // the reserves that take it are all full: say what fills the first of them
    const taking = linked.filter((d) => waiting.some((st) => accepts(d, st.id)));
    if (taking.length && taking.every((d) => depotRoom(d, buildOf(rules, d.build)) <= 0)) return fullWhy(rules, taking[0]);
    if (by !== null) return why("byproduct_full", { item: rules.items.find((i) => i.id === by)?.name ?? by });
    return why("output_full");
  }
  const lacking = missingInput(p, w);
  if (lacking === null) return null;
  const item = rules.items.find((i) => i.id === lacking)?.name ?? lacking;
  const depots = s.placed.filter((d) => d.built && buildOf(rules, d.build)?.role === "depot");
  if (!depots.length) return why("no_depot_built");
  if (!linkedDepots(s, rules, p.id, routeOf).length) return why("no_path_reserve");
  const relays = s.placed.filter((r) => r.built && buildOf(rules, r.build)?.role === "relay");
  if (!relays.length) return why("no_relay", { item });
  const relayIds = new Set(relays.map((r) => r.id));
  if (!s.citizens.some((z) => z.job !== null && relayIds.has(z.job))) return why("no_porter", { item });
  // a reserve holds it, but no path links that reserve to this workshop: say so, the stock is not lost
  const apart = depots.find((d) => amountOf(d.store, lacking) > 0 && !routeOf(s, p.id, d.id));
  if (apart) return why("reserve_not_linked", { item, build: buildOf(rules, apart.build)?.name ?? "" });
  return why("input_empty", { item });
}
