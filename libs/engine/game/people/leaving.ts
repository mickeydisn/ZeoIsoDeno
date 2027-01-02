/** Leaving a job: the crew that is cut, what the hands put down first, the way home. */
import { roomFor as storeRoom, takes } from "../goods/stacks.ts";
import { tableBuilds } from "../work/tableWork.ts";
import { byCourts } from "../roads/walls.ts";
import { centerOf } from "../roads/graph.ts";
import { placedOf } from "../kinds.ts";
import { buildOf } from "../rules/lookup.ts";
import { addTo, amountOf, stockTotal } from "../goods/piles.ts";
import { outCapOf } from "../goods/workshopStock.ts";
import { settle } from "../carriers/promised.ts";
import type { Ctx } from "../ctx.ts";
import type { Citizen, Placed } from "../types.ts";

/**
 * Only `keep` people stay at `p`: the last ones that came go, the ones the player sent last of all; one that carries
 * something puts it down first.
 */
export function dismiss(c: Ctx, p: Placed, keep: number) {
  const crew = c.s.citizens.filter((z) => z.job === p.id && !z.stuck && !z.quit);
  if (crew.length <= keep) return;
  const order = crew.sort((a, b) => Number(!!a.pinned) - Number(!!b.pinned) || (b.since ?? 0) - (a.since ?? 0) || b.id - a.id);
  for (const z of order.slice(0, crew.length - keep)) {
    if (z.carry && z.carry.n > 0) z.quit = true;
    else release(c, z);
  }
}

/** How many of `item` may go back to the output of the workshop `p`; null when it does not make it. */
export function returnRoom(c: Ctx, p: Placed, item: string): number | null {
  const def = buildOf(c.rules, p.build), w = def?.workshop;
  if (!w) return null;
  const made = def.tableOf ? tableBuilds(c.rules, p).some((b) => b.workshop!.out.some((o) => o.id === item)) : w.out.some((o) => o.id === item);
  return made ? Math.max(0, outCapOf(c.s, c.rules, p, w) - (def.tableOf ? amountOf(p.store, item) : stockTotal(p))) : null;
}

/**
 * Empties the hands of a citizen who is let go, so that no piece is lost: back into the reserve or the output it was
 * taken from, else into the reserves with room (nearest first), else in excess into a reserve, and with no reserve at
 * all into the building it came from or worked at.
 */
export function putDown(c: Ctx, cit: Citizen) {
  const carry = cit.carry;
  if (!carry) return;
  const from = cit.from === undefined ? undefined : placedOf(c.s, cit.from);
  const work = from ?? (cit.job === null ? undefined : placedOf(c.s, cit.job)) ?? placedOf(c.s, cit.home);
  const depot = (p: Placed) => p.built && buildOf(c.rules, p.build)?.role === "depot";
  const put = (p: Placed, room: number) => {
    const n = Math.min(carry.n, room);
    if (n > 0) addTo(p.store, carry.id, n);
    carry.n -= Math.max(0, n);
  };
  if (from && depot(from)) put(from, carry.n);
  else if (from) put(from, returnRoom(c, from, carry.id) ?? 0);
  const at = work ? centerOf(work) : cit;
  const far = (p: Placed) => Math.hypot(centerOf(p).x - at.x, centerOf(p).y - at.y);
  const depots = carry.n > 0 ? c.s.placed.filter(depot).sort((a, b) => far(a) - far(b)) : [];
  for (const d of depots) if (takes(c.rules, d, carry.id)) put(d, storeRoom(c.rules, d, carry.id));
  const last = depots.find((d) => takes(c.rules, d, carry.id)) ?? depots[0] ?? work;
  if (last) put(last, carry.n);
  if (carry.n <= 0) cit.carry = null;
  settle(c, cit);
}

/** The citizen leaves its job (it was lost or the way is cut) and walks home. */
export function release(c: Ctx, cit: Citizen) {
  const post = cit.job === null ? undefined : placedOf(c.s, cit.job);
  // the next one of the crew becomes the first
  if (post && post.worker === cit.id) post.worker = c.s.citizens.find((z) => z !== cit && z.job === post.id)?.id ?? null;
  delete cit.pinned;
  delete cit.quit;
  delete cit.helps;
  delete cit.since;
  delete cit.stuck;
  putDown(c, cit);
  delete cit.from;
  cit.job = null;
  if (c.open) c.open = null;
  if (c.spare) c.spare = null;
  cit.depot = null;
  delete cit.at;
  delete cit.trip;
  const home = placedOf(c.s, cit.home);
  cit.phase = "home";
  cit.route = home ? byCourts(c, cit, [centerOf(home)]) : [];
  cit.leg = 0;
  cit.timer = 0;
  settle(c, cit);
}
