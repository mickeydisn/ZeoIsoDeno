/** The walk of a citizen along its route, how often one that waits looks again, and the reasons shown to the player. */
import { walkFactor } from "../quarters/bonus.ts";
import { ageWhy } from "../goods/stacks.ts";
import { bumpTraffic } from "../conf.ts";
import { paceOf } from "../day/rules.ts";
import { tileKey } from "../roads/graph.ts";
import { buildOf, nameOf } from "../rules/lookup.ts";
import { paceAt } from "../roads/roads.ts";
import { jamFactor, wearStep } from "../roads/traffic.ts";
import { ledWay } from "../roads/walls.ts";
import { speedOf } from "../research/effects.ts";
import type { Ctx } from "../ctx.ts";
import type { Citizen, Placed, Point, Rules, Why } from "../types.ts";

export { bedsOf } from "../research/effects.ts"; // for the to-do list of the page (gameUi/todo.ts)

/** How often (game seconds) a waiting citizen looks again. */
export const RETRY = 1;

/** A step of the simulation is never longer than this, so a big `dt` walks the same way as small ones. */
export const MAX_STEP = 0.25;

export const why = (code: string, vars?: Why["vars"]): Why => ({ code, ...(vars ? { vars } : {}) });

/** Walks along the route; true when the end is reached. */
export function walk(c: Ctx, cit: Citizen, dt: number): boolean {
  if (!c.rules.settings.trailSteps) return walkRoute(c, cit, dt);
  const x = Math.round(cit.x), y = Math.round(cit.y);
  const end = walkRoute(c, cit, dt);
  if (x !== Math.round(cit.x) || y !== Math.round(cit.y)) wearStep(c, cit);
  return end;
}

function walkRoute(c: Ctx, cit: Citizen, dt: number): boolean {
  let reach = (c.speed ?? speedOf(c.s, c.rules)) * dt * (cit.job === null ? 1 : paceOf(c.rules, cit)) * walkFactor(c.s, c.rules, cit); // tiles of a dirt track
  while (cit.leg < cit.route.length) {
    const to = cit.route[cit.leg];
    const dx = to.x - cit.x, dy = to.y - cit.y;
    const d = Math.hypot(dx, dy);
    // a better path is walked faster; the last steps to a building keep the pace of the tile left
    const on = c.s.paths[tileKey(to.x, to.y)] ? to : cit.route[cit.leg - 1];
    let pace = on ? paceAt(c.s, c.rules, on.x, on.y) : 1;
    if (on && cit.carry) pace *= jamFactor(c.s, c.rules, tileKey(on.x, on.y)); // a jam slows the loaded ones
    if (d / pace <= reach) {
      cit.x = to.x;
      cit.y = to.y;
      reach -= d / pace;
      cit.leg++;
      // the pieces it carries went over this path tile (the flow view)
      if (cit.carry && cit.carry.n > 0 && c.s.paths[tileKey(to.x, to.y)]) bumpTraffic(c.s, c.rules, tileKey(to.x, to.y), cit.carry.n);
    } else {
      cit.x += dx / d * reach * pace;
      cit.y += dy / d * reach * pace;
      return false;
    }
  }
  return true;
}

/** Sends a citizen by these points, never through the walls of a growing building. Point 0 is where it should stand: it leaves from where it is. */
export function goTo(c: Ctx, cit: Citizen, phase: Citizen["phase"], points: Point[]) {
  const from = { x: cit.x, y: cit.y };
  cit.phase = phase;
  cit.route = [from, ...ledWay(c, from, points)];
  cit.leg = 1;
  cit.timer = 0;
}

/** "Reserve full of X": the full reserve says what fills it (its biggest stack), so the player knows what to take out; `item`: or its places of that age are. */
export function fullWhy(rules: Rules, depot: Placed, item?: string): Why {
  const aged = item === undefined ? null : ageWhy(rules, [depot], item);
  if (aged) return aged;
  const big = [...depot.store].sort((a, b) => b.n - a.n)[0];
  return why("reserve_full", { item: big ? nameOf(rules, big.id) : "", build: buildOf(rules, depot.build)?.name ?? "" });
}
