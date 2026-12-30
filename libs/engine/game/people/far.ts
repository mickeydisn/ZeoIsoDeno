/**
 * Far crowds: above `settings.nearCitizens` citizens, the workers of the posts far from the player are
 * not walked any more. Each one brings a full load every `loop` seconds (the time the walk would take).
 */
import { walkFactor } from "../quarters/bonus.ts";
import { taken } from "../work/harvest.ts";
import { roomFor as storeRoom } from "../goods/stacks.ts";
import type { Ctx } from "../ctx.ts";
import { paceOf } from "../day/rules.ts";
import { centerOf, tileKey } from "../roads/graph.ts";
import { bestDepot, noDepotWhy } from "./jobs.ts";
import { isOff } from "../conf.ts";
import { extractorOf } from "../sites/levels.ts";
import { powerFactor } from "../machines/power.ts";
import { paceAt } from "../roads/roads.ts";
import { made } from "../goods/stats.ts";
import { buildOf, goneCode, goneWhy, nameOf } from "../rules/lookup.ts";
import { addTo } from "../goods/piles.ts";
import { takesOf, speedOf } from "../research/effects.ts";
import { fullWhy, why } from "./walking.ts";
import { placedOf } from "../kinds.ts";
import { routeBetween } from "../roads/links.ts";
import { postRoom } from "../carriers/transport.ts";
import type { Citizen, ExtractorDef, Placed, Point } from "../types.ts";

/** Seconds the walk loses at each change of phase (a step is never exact). Measured in far_test.ts. */
const OVERHEAD = 0.8;
const GATHERING = ["gather", "toPlant", "cut", "fromPlant", "toDepot", "drop", "toPost"];

export interface FarHooks {
  /** Seconds of one piece at this post. */
  piece(c: Ctx, ex: ExtractorDef, post: Placed, cit: Citizen): number;
  /** One piece off the plants around the post. */
  take(c: Ctx, post: Placed, ex: ExtractorDef): "ok" | "regrow" | "gone";
}

function isFar(c: Ctx, p: Point): boolean {
  const set = c.rules.settings, player = c.s.player;
  if (c.s.citizens.length <= (set.nearCitizens ?? 150)) return false;
  return !player || Math.hypot(player.x - p.x, player.y - p.y) > (set.nearRadius ?? 48);
}

/** Seconds of the walk along a route, with the pace of its path tiles. */
function walkSeconds(c: Ctx, route: Point[]): number {
  let tiles = 0;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    const on = c.s.paths[tileKey(b.x, b.y)] ? b : a;
    tiles += Math.hypot(b.x - a.x, b.y - a.y) / paceAt(c.s, c.rules, on.x, on.y);
  }
  return tiles / speedOf(c.s, c.rules);
}

/** True: this citizen was computed by rate, nothing else to do for it. */
export function stepFar(c: Ctx, cit: Citizen, dt: number, hooks: FarHooks): boolean {
  const post = cit.job === null || !GATHERING.includes(cit.phase) || cit.quit ? undefined : placedOf(c.s, cit.job);
  const ex = post && extractorOf(buildOf(c.rules, post.build), post);
  // (stopped for enough in the reserves, or a machine without power: the walked step says so, as near)
  if (!post || !ex || isOff(post) || post.enough || powerFactor(c.s, c.rules, post) <= 0 || !isFar(c, centerOf(post)) || (post.supply !== null && post.supply < ex.need) || postRoom(c, cit, post, ex.item, true) !== null) {
    if (cit.far) {
      delete cit.far; // near again (or its job changed): it walks from its post
      cit.timer = 0;
    }
    return false;
  }
  if (!cit.far) {
    cit.far = true;
    cit.phase = "gather";
    const mid = centerOf(post);
    cit.x = mid.x;
    cit.y = mid.y;
    cit.route = [];
    delete cit.target;
    cit.timer = 0;
  }
  cit.timer += dt;
  // looked at once a game second only: the time over the loop is carried to the next one, nothing is lost
  if (Math.floor(cit.timer) === Math.floor(cit.timer - dt)) return true;
  const depot = (cit.depot === null ? undefined : placedOf(c.s, cit.depot)) ?? bestDepot(c, post.id, ex.item);
  const route = depot && routeBetween(c, post.id, depot.id);
  if (!depot || !route) {
    cit.depot = null;
    cit.why = noDepotWhy(c, post.id, ex.item);
    cit.timer = 0;
    return true;
  }
  cit.depot = depot.id;
  const load = takesOf(c.s, c.rules, cit, post);
  const loop = load * hooks.piece(c, ex, post, cit) + 2 * walkSeconds(c, route) / (paceOf(c.rules, cit) * walkFactor(c.s, c.rules, cit)) + c.rules.settings.dropSeconds + OVERHEAD;
  if (cit.timer < loop) return true;
  const carry = cit.carry ?? (cit.carry = { id: ex.item, n: 0 });
  while (carry.n < load) {
    const took = hooks.take(c, post, ex);
    if (took !== "ok") {
      post.empty = took === "gone" ? goneCode(ex) : "plants_regrow";
      cit.why = took === "gone" ? goneWhy(c.rules, ex) : why(post.empty, { item: nameOf(c.rules, ex.item) });
      break;
    }
    delete post.empty;
    taken(c, carry, ex.item, post);
  }
  const put = Math.min(storeRoom(c.rules, depot, carry.id), carry.n);
  if (put > 0) {
    addTo(depot.store, carry.id, put);
    made(c, carry.id, put, post.id, false);
    c.events.push({ type: "delivered", id: cit.id, item: carry.id, n: put, depot: depot.id });
    carry.n -= put;
  }
  if (carry.n > 0) {
    cit.why = fullWhy(c.rules, depot, carry.id);
    cit.depot = null; // another reserve may have room
    cit.timer = 0;
    return true;
  }
  cit.carry = null;
  if (!post.empty) cit.why = null;
  cit.timer -= loop;
  return true;
}
