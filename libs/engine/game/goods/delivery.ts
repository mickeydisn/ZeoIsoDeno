/** A harvester's load: from the post to a reserve linked to it (toDepot -> drop -> back to the post). */
import { roomFor as storeRoom } from "./stacks.ts";
import type { Ctx } from "../ctx.ts";
import { beltDrains } from "../machines/belts.ts";
import { bestDepot, noDepotWhy } from "../people/jobs.ts";
import { buildOf } from "../rules/lookup.ts";
import { made } from "./stats.ts";
import { addTo, stockTotal, takeFrom } from "./piles.ts";
import { goTo, RETRY, fullWhy, walk, why } from "../people/walking.ts";
import { placedOf } from "../kinds.ts";
import { release } from "../people/leaving.ts";
import { postRoom } from "../carriers/transport.ts";
import { takesOf } from "../research/effects.ts";
import { routeBetween } from "../roads/links.ts";
import type { Citizen, ExtractorDef, Placed } from "../types.ts";

/** Pieces a post keeps on the spot for a belt or an arm. */
const POST_HOLDS = 8;

/** The load is full (or all there is): once every RETRY, it is left at the post for a line, or a depot is chosen. */
export function bringLoad(c: Ctx, cit: Citizen, post: Placed, ex: ExtractorDef, dt: number) {
  cit.timer += dt;
  if (cit.timer < RETRY) return;
  cit.timer = 0;
  // a line or an arm takes from the post: the load is left there, no walk to a reserve
  if (beltDrains(c.s, c.rules, post)) return leaveAtPost(cit, post, POST_HOLDS);
  // a transporter serves the post: the load is left there while there is room, else (it does not keep up) it is carried as before
  const holds = postRoom(c, cit, post, ex.item);
  if (holds !== null && stockTotal(post) + cit.carry!.n <= holds) return leaveAtPost(cit, post, holds);
  // nobody takes what a transporter left any more: it goes with this load
  if (holds === null) topUp(c, cit, post, ex.item);
  const depot = bestDepot(c, post.id, ex.item);
  if (!depot) {
    cit.why = noDepotWhy(c, post.id, ex.item);
    return;
  }
  cit.depot = depot.id;
  cit.why = null;
  goTo(c, cit, "toDepot", routeBetween(c, post.id, depot.id)!);
}

function topUp(c: Ctx, cit: Citizen, post: Placed, item: string) {
  const carry = cit.carry!, left = post.store.find((x) => x.id === item);
  const n = Math.min(left?.n ?? 0, takesOf(c.s, c.rules, cit, post) - carry.n);
  if (n <= 0) return;
  takeFrom(post.store, item, n);
  carry.n += n;
}

function leaveAtPost(cit: Citizen, post: Placed, holds: number) {
  const carry = cit.carry!;
  const put = Math.min(carry.n, Math.max(0, holds - stockTotal(post)));
  if (put > 0) addTo(post.store, carry.id, put);
  carry.n -= put;
  cit.why = carry.n > 0 ? why("output_full") : null;
  if (carry.n <= 0) cit.carry = null;
}

export function toDepot(c: Ctx, cit: Citizen, dt: number) {
  if (!walk(c, cit, dt)) return;
  cit.phase = "drop";
  cit.timer = 0;
}

/** At the reserve: puts the load down, then walks back to the post (or leaves, when the crew was cut). */
export function drop(c: Ctx, cit: Citizen, dt: number) {
  const set = c.rules.settings;
  cit.timer += dt;
  if (cit.timer < set.dropSeconds) return;
  const depot = cit.depot === null ? undefined : placedOf(c.s, cit.depot);
  const def = depot && buildOf(c.rules, depot.build);
  const carry = cit.carry;
  if (!depot || !def || !carry) return release(c, cit);
  const room = storeRoom(c.rules, depot, carry.id);
  const put = Math.min(room, carry.n);
  if (put <= 0) return reserveFull(c, cit, depot, carry.id);
  const slot = depot.store.find((x) => x.id === carry.id);
  if (slot) slot.n += put;
  else depot.store.push({ id: carry.id, n: put });
  made(c, carry.id, put, cit.job ?? undefined, false);
  c.events.push({ type: "delivered", id: cit.id, item: carry.id, n: put, depot: depot.id });
  carry.n -= put;
  if (carry.n > 0) {
    cit.why = fullWhy(c.rules, depot, carry.id);
    cit.timer = set.dropSeconds - RETRY;
    return;
  }
  cit.carry = null;
  cit.why = null;
  if (cit.quit) return release(c, cit); // it put down what it carried, then leaves
  const back = cit.job === null ? null : routeBetween(c, depot.id, cit.job);
  if (back) goTo(c, cit, "toPost", back);
  else release(c, cit); // the path was cut: go home and look again
}

/** The reserve filled up meanwhile: another linked one with room takes the load, else wait and look again. */
function reserveFull(c: Ctx, cit: Citizen, depot: Placed, item: string) {
  const other = cit.job === null ? null : bestDepot(c, cit.job, item);
  const way = other && other.id !== depot.id ? routeBetween(c, depot.id, other.id) : null;
  if (way) {
    cit.depot = other!.id;
    cit.why = null;
    goTo(c, cit, "toDepot", way);
    return;
  }
  cit.why = fullWhy(c.rules, depot, item);
  cit.timer = c.rules.settings.dropSeconds - RETRY; // look again in a second
}
