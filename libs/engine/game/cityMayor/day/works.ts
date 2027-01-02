/**
 * The works of a section, step by step of the game time: he walks there, plants his stakes, has the road laid
 * (../../roads/works.ts), puts up the quarter and sees its first houses come.
 */
import { buildOn } from "../../sites/building.ts";
import { placedOf, Refusal } from "../../common.ts";
import type { Ctx } from "../../ctx.ts";
import { noted } from "../../history/record.ts";
import { forgetKinds } from "../../kinds.ts";
import { tileKey } from "../../roads/graph.ts";
import { roadWorkOf } from "../../roads/works.ts";
import { say } from "../../rules.ts";
import { buildOf } from "../../rules/lookup.ts";
import { streetTiles } from "../../streets/route.ts";
import type { Placed, Point } from "../../types.ts";
import { middle } from "../plan/decide.ts";
import { TUNE } from "../tune.ts";
import type { Job, MayorState, Section } from "../types.ts";
import { growFree, placeFree } from "./free.ts";
import { next, orderDone, orderRoads, skip, turn } from "./job.ts";
import { joinLine } from "./join.ts";
import { apart, walk, wayTo } from "./walk.ts";

export function stakesFor(c: Ctx, { roads, width, quarter }: Section): Point[] {
  const list = [...roads.flatMap((road) => road.length < 3 ? [] : (width === 2 ? sidesOf(road) : road.filter((_, i) => i % TUNE.playerDay.apart === 0))), ...quarter?.corners ?? []];
  const wet = new Set(c.view?.water?.(list).map((t) => tileKey(t.x, t.y)));
  return list.filter((t) => !wet.has(tileKey(t.x, t.y)));
}
/** Two by two, one on each side of the street. */
function sidesOf(line: Point[]): Point[] {
  const { apart: every } = TUNE.playerDay, own = new Set(streetTiles(line).map((t) => tileKey(t.x, t.y)));
  return line.flatMap((t, i) => {
    if (i % every && i !== line.length - 1) return [];
    const q = line[i + 1] ?? line[i - 1], [ux, uy] = Math.abs(q.x - t.x) >= Math.abs(q.y - t.y) ? [0, 1] : [1, 0];
    const out = (way: number) => {
      let p = { x: t.x, y: t.y };
      while (own.has(tileKey(p.x + ux * way, p.y + uy * way))) p = { x: p.x + ux * way, y: p.y + uy * way };
      return p;
    };
    return [out(-1), out(1)];
  });
}

export function work(c: Ctx, m: MayorState, job: Job, dt: number): void {
  switch (m.phase) {
    case "go":
      if (walk(c, m, dt)) turn(m, "stake");
      return;
    case "stake": {
      const to = job.stakes[job.planted];
      if (!to) return turn(m, "road");
      if (!m.route.length && apart(m.at!, to) > 0.1) m.route = wayTo(c, m.at!, to);
      if (!walk(c, m, dt)) return void (m.timer = 0);
      if (m.timer < TUNE.playerDay.stake) return;
      job.planted++, m.timer = 0;
      return;
    }
    case "road":
      return road(c, m, job, dt);
    case "build":
      return build(c, m, job, dt);
    case "start":
      return start(c, m, job);
  }
}

/** The roads of the section, one after another; he walks along as they come. */
function road(c: Ctx, m: MayorState, job: Job, dt: number): void {
  const going = job.road === undefined ? undefined : roadWorkOf(c.s, job.road);
  if (going) {
    const i = Math.min(going.at, going.tiles.length / 2 - 1), at = { x: going.tiles[2 * i], y: going.tiles[2 * i + 1] };
    if (!m.route.length && apart(m.at!, at) > 2.5) m.route = wayTo(c, m.at!, at);
    walk(c, m, dt);
    return;
  }
  if (job.road !== undefined) {
    const end = c.events.find((e) => e.type === "roadDone" && e.id === job.road);
    delete job.road;
    // nothing of it could be laid: not tried again
    if (end?.type === "roadDone" && !end.laid && end.refused) skip(c, m, job, end.text);
  }
  if (job.ordered < job.roads.length) {
    try {
      job.road = orderRoads(c, job, job.ordered++);
    } catch (e) {
      // a piece of a square may be done already, or have no room: the others go on
      if (!(e instanceof Refusal)) throw e;
      if (e.code !== "path_nothing") skip(c, m, job, say(c.rules, e.code, e.vars));
    }
    return;
  }
  if (job.quarter && job.id === undefined) return turn(m, "build", wayTo(c, m.at!, job.stakes.at(-1) ?? middle(job)));
  const quarter = job.id === undefined ? undefined : placedOf(c.s, job.id);
  // the ground may have left its street too low or too high for this opening
  const line = quarter && job.roads.length < TUNE.playerDay.waysIn && joinLine(c.s, quarter, c.view);
  if (line) return void (job.roads = [...job.roads, line]);
  if (quarter) growFree(c, quarter, TUNE.playerDay.units);
  finished(m, job);
  next(c, m);
}

function build(c: Ctx, m: MayorState, job: Job, dt: number): void {
  if (!walk(c, m, dt)) return void (m.timer = 0);
  const { quarter } = job;
  if (job.id === undefined) {
    // what stands is another list from now on: the routes kept are those of before
    c.s.placed = [...c.s.placed];
    c.routes = c.graph = undefined;
    job.id = placeFree(c, quarter!.build, quarter!).id;
    forgetKinds(c.s);
    return;
  }
  const p = placedOf(c.s, job.id), def = p && buildOf(c.rules, p.build);
  // the player took it down
  if (!p || !def) return next(c, m);
  if (!p.built) buildOn(c, p, def, def.seconds * dt / TUNE.playerDay.site);
  if (p.built) turn(m, "start");
}

/** The first houses are the generator's work, off the page. */
function start(c: Ctx, m: MayorState, job: Job): void {
  const p = placedOf(c.s, job.id!);
  if (!p) return next(c, m);
  if (!p.grow?.grown.length) {
    if (m.timer < TUNE.playerDay.late) return;
    // nothing of the quarter holds there
    takeAway(c, p);
    skip(c, m, job, say(c.rules, "ground_taken"));
    return next(c, m);
  }
  // its gate is known now: the street is laid up to it, then it grows
  Object.assign(job, { roads: [], width: 2, ordered: 0, stakes: [], planted: 0 });
  turn(m, "road");
}

function takeAway(c: Ctx, p: Placed): void {
  noted(c, "dismantle", p.build);
  c.s.placed = c.s.placed.filter((q) => q !== p);
  c.routes = c.graph = undefined;
  forgetKinds(c.s);
}

/** Counts what was asked for. */
function finished(m: MayorState, job: Job): void {
  const [order] = m.orders;
  if (m.mode !== "orders" || !order) return;
  if (order.do === "quarter" && job.quarter?.build === order.build) orderDone(m);
  if (order.do !== "extend" || job.what !== "street") return;
  const left = (order.left ?? 1) - 1;
  if (left > 0) m.orders = [{ ...order, left }, ...m.orders.slice(1)];
  else orderDone(m);
}
