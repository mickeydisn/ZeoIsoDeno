/**
 * The day of the mayor: he asks what to do, takes the first section of the answer the rules allow, and does its works
 * (works.ts). Nothing here plans: the page answers when `asked` is set (../plan/). What the rules refuse is left aside
 * with its reason.
 */
import { cloneForTick } from "../../saves/clone.ts";
import { placedOf, Refusal } from "../../common.ts";
import type { Ctx } from "../../ctx.ts";
import { loadHabits } from "../../mayor/know/habits.ts";
import { say } from "../../rules.ts";
import { byNearness, middle, pathsNear } from "../plan/decide.ts";
import { cityStamp } from "../plan/ground.ts";
import { stepMayorDig } from "../chores/dig.ts";
import { stepMayorGear } from "../chores/gear.ts";
import { stepMayorTrade } from "../chores/trade.ts";
import { handsOf } from "../orders.ts";
import { doorOf, hallOf, quartersOf, unitsIn } from "../hall.ts";
import { TUNE } from "../tune.ts";
import type { MayorOrder, MayorState, Section } from "../types.ts";
import { growFree, PAVING, placeFree } from "./free.ts";
import { next, orderDone, orderRoads, skip, turn } from "./job.ts";
import { joinLine } from "./join.ts";
import { paveOne } from "./pave.ts";
import { walk, wayTo } from "./walk.ts";
import { stakesFor, work } from "./works.ts";

/** Would the rules take this section now? Tried on a copy of the game; the reason, or null. */
function refusal(c: Ctx, section: Section): string | null {
  const copy: Ctx = { ...c, s: cloneForTick(c.s), events: [], routes: undefined, graph: undefined };
  copy.s.placed = [...copy.s.placed];
  try {
    if (section.quarter) placeFree(copy, section.quarter.build, section.quarter);
    copy.s.placed = c.s.placed;
    // a street is one road; a square is many small ones: the first is enough
    if (section.roads.length) orderRoads(copy, section, 0);
    return null;
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    return say(c.rules, e.code, e.vars);
  }
}

/** Takes the first of these sections the rules allow, and keeps those that will still be worth doing after it. */
function take(c: Ctx, m: MayorState, sections: Section[], refused?: (section: Section, why: string) => void): boolean {
  delete m.ahead;
  for (const [i, section] of sections.entries()) {
    const why = refusal(c, section);
    if (why !== null) {
      refused?.(section, why);
      continue;
    }
    // the streets of one answer are so many choices for the next one, the mendings are all to do
    const later = sections.slice(i + 1).filter((s) => s.what === "widen" || s.what === "spur");
    if (later.length) m.ahead = later;
    m.job = { ...section, stakes: stakesFor(c, section), planted: 0, ordered: 0 };
    turn(m, "go", wayTo(c, m.at!, m.job.stakes[0] ?? middle(section)));
    return true;
  }
  return false;
}

/** The answer to his question. */
export function answered(c: Ctx, m: MayorState, sections: Section[]): void {
  delete m.asked;
  if (take(c, m, sections, (section, why) => skip(c, m, section, why))) return;
  // all refused: the plan is read again without them
  if (sections.length) return turn(m, "think");
  if (m.mode === "auto") m.rest = "room";
  else if (m.orders[0] && m.orders[0].do !== "mend") m.lost = true, m.why = whyNot(c, m, m.orders[0]);
  orderDone(m);
  next(c, m);
}

/** Why the plan has nothing for this order. */
function whyNot(c: Ctx, m: MayorState, order: MayorOrder): string {
  const refused = m.skipped.findLast((k) => order.do === "quarter" ? k.build === order.build : k.what === "street");
  if (refused) return refused.why;
  const paths = new Set(Object.keys(c.s.paths));
  if (!pathsNear(hallOf(c.s, c.rules)!.cells, paths, TUNE.playerPlan.seek).length) return "aucune rue n'arrive près du totem";
  return order.do === "quarter" ? "aucun terrain assez grand n'est libre le long des rues" : "aucune nouvelle rue ne peut partir des rues du totem";
}

/** More units in the quarter asked, else in the smallest one of its sort that can; the reason when none does. */
function enlarge(c: Ctx, id: number): string | null {
  const p = placedOf(c.s, id);
  if (!p) return "ce quartier n'est plus là";
  const others = quartersOf(c.s, c.rules).filter((q) => q !== p && q.build === p.build && q.grow).sort((a, b) => unitsIn(a) - unitsIn(b));
  if ([p, ...others].some((q) => growFree(c, q, TUNE.playerDay.more))) return null;
  return p.grow?.order ? "une commande est déjà en cours dans ce quartier" : "aucun quartier de cette sorte n'a de place pour grandir";
}

export function stepMayor(c: Ctx, dt: number): void {
  const m = c.s.mayor;
  // a mayor with the player's hands acts by the player's actions alone (../../mayor/think.ts)
  if (!m || m.mode === "off" || handsOf(m, c.rules) !== "own") return;
  loadHabits(c.rules);
  const { pave, look } = TUNE.playerDay, { city } = TUNE.playerOrders;
  const hall = hallOf(c.s, c.rules);
  // no totem: he stands still until there is one
  if (!hall) return;
  if (m.mode === "auto") stepMayorTrade(c, dt), stepMayorGear(c, dt), stepMayorDig(c, dt);
  m.at ??= doorOf(hall);
  m.timer += dt;
  const { job } = m;
  const resting = m.phase === "idle" || m.phase === "home";
  if (m.mode === "auto" && resting && Math.floor(c.s.time / pave) !== Math.floor((c.s.time - dt) / pave)) paveOne(c);
  switch (m.phase) {
    case "idle":
      if (lateJoin(c, m)) return;
      if (m.mode === "orders" && !m.orders.length || m.timer < look && m.rest) return;
      // the city changed after he was done: what was refused may be possible now
      if (m.rest && cityStamp(c.s) === m.seen) return void (m.timer = 0);
      if (m.rest) m.skipped = [];
      delete m.rest;
      if (m.mode === "auto" && quartersOf(c.s, c.rules).length >= city) return void (m.rest = "size", m.seen = cityStamp(c.s), m.timer = 0);
      return turn(m, "think");
    case "home":
      return walk(c, m, dt) ? turn(m, "idle") : undefined;
    case "think":
      return think(c, m);
  }
  if (!job) return turn(m, "think");
  try {
    work(c, m, job, dt);
  } catch (e) {
    if (!(e instanceof Refusal)) throw e;
    skip(c, m, job, say(c.rules, e.code, e.vars));
    next(c, m);
  }
}

function think(c: Ctx, m: MayorState): void {
  const [order] = m.orders;
  if (m.mode === "orders" && order?.do === "enlarge") {
    const why = enlarge(c, order.id);
    if (why) m.lost = true, m.why = why;
    orderDone(m);
    return next(c, m);
  }
  if (m.asked || lateJoin(c, m)) return;
  // what is left of the last answer, the nearest first
  if (m.ahead && take(c, m, byNearness(m.ahead, m.at))) return;
  m.asks++, m.asked = true;
}

/** A quarter that has grown may have shut the way in: looked at once, when its units have come. */
function lateJoin(c: Ctx, m: MayorState): boolean {
  const p = c.s.placed.find((q) => q.gift?.site && !q.gift.seen && q.grow?.grown.length && !q.grow.order);
  if (!p) return false;
  p.gift = { ...p.gift!, seen: true };
  const line = joinLine(c.s, p, c.view);
  if (!line) return false;
  m.job = { what: "spur", path: PAVING, roads: [line], width: 2, stakes: [], planted: 0, ordered: 0 };
  turn(m, "go", wayTo(c, m.at!, line[0]));
  return true;
}

