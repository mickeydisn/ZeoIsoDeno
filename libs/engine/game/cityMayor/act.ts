/**
 * The day of the mayor, step by step of the game time: he asks what to do, walks there, plants his stakes, has the road
 * laid (../roads/works.ts), puts up the quarter and sees its first houses come. Nothing here plans: the page answers when
 * `asked` is set (ground.ts, decide.ts). What the rules refuse is left aside with its reason.
 */
import { buildOn } from "../sites/building.ts";
import { cloneForTick } from "../saves/clone.ts";
import { placedOf, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { tileKey } from "../roads/graph.ts";
import { forgetKinds } from "../kinds.ts";
import { orderRoad, roadWorkOf } from "../roads/works.ts";
import { say } from "../rules.ts";
import { streetTiles } from "../streets/route.ts";
import type { Placed, Point } from "../types.ts";
import { middle } from "./decide.ts";
import { growFree, PAID, PAVING, placeFree } from "./free.ts";
import { cityStamp } from "./ground.ts";
import { joinLine } from "./join.ts";
import { paveOne } from "./pave.ts";
import { stepMayorTrade } from "./trade.ts";
import { stepMayorDig } from "./dig.ts";
import { stepMayorGear } from "./gear.ts";
import { doorOf, hallOf, quartersOf } from "./hall.ts";
import { CITY, type Job, type MayorState, type Phase, type Section } from "./types.ts";
import { apart, walk, wayTo } from "./walk.ts";
import { buildOf } from "../rules/lookup.ts";

/** Seconds of a stake, and of the site of a quarter; before he leaves a quarter whose start does not come. */
const STAKE = 0.7, SITE = 8, LATE = 90;
/** Tiles of line between two stakes. */
const APART = 5;
/** Seconds before he looks again whether the city changed, once he has nothing to do. */
const LOOK = 30;
/** Seconds between two stretches bettered while he rests. */
const PAVE = 20;
/** Units a new quarter gets, and those of an order to enlarge one. */
export const UNITS = 5, MORE = 3;
/** Streets tried from a quarter to its street. */
const WAYS_IN = 3;
/** Refusals kept at most. */
const KEPT = 40;

function turn(m: MayorState, phase: Phase, route: Point[] = []): void {
  m.phase = phase, m.timer = 0, m.route = route;
}

/** What next: another section when there is an order or a city to make, else back to the totem. */
function next(c: Ctx, m: MayorState): void {
  delete m.job;
  // between two works, on his own: a stretch of road bettered, if there is some to spare
  if (m.mode === "auto") paveOne(c);
  const hall = hallOf(c.s, c.rules)!;
  if (m.mode === "auto" && quartersOf(c.s, c.rules).length >= CITY) m.rest = "size";
  if (m.rest || (m.mode === "orders" && !m.orders.length)) {
    m.seen = cityStamp(c.s);
    return turn(m, "home", wayTo(c, m.at!, doorOf(hall)));
  }
  turn(m, "think");
}

/** An order is done, or cannot be. */
function orderDone(m: MayorState): void {
  if (m.mode === "orders") m.orders = m.orders.slice(1);
}

/** The section is left aside. */
function skip(c: Ctx, m: MayorState, section: Section, why: string): void {
  m.skipped = [...m.skipped, { ...middle(section), what: section.what, ...(section.quarter ? { build: section.quarter.build } : {}), why }].slice(-KEPT);
}

const orderRoads = (c: Ctx, { roads, width, path }: Section, i: number): number =>
  orderRoad(c, { tiles: roads[i], width, flat: true, by: "mayor", paid: PAID, kind: path });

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

/** The answer to his question: the first section the rules take. */
export function answered(c: Ctx, m: MayorState, sections: Section[]): void {
  delete m.asked;
  for (const section of sections) {
    const why = refusal(c, section);
    if (why !== null) {
      skip(c, m, section, why);
      continue;
    }
    m.job = { ...section, stakes: stakesFor(c, section), planted: 0, ordered: 0 };
    return turn(m, "go", wayTo(c, m.at!, m.job.stakes[0] ?? middle(section)));
  }
  // all refused: the plan is read again without them
  if (sections.length) return turn(m, "think");
  if (m.mode === "auto") m.rest = "room";
  else if (m.orders[0]?.do !== "mend") m.lost = true;
  orderDone(m);
  next(c, m);
}

function stakesFor(c: Ctx, { roads, width, quarter }: Section): Point[] {
  const list = [...roads.flatMap((road) => road.length < 3 ? [] : (width === 2 ? sidesOf(road) : road.filter((_, i) => i % APART === 0))), ...quarter?.corners ?? []];
  const wet = new Set(c.view?.water?.(list).map((t) => tileKey(t.x, t.y)));
  return list.filter((t) => !wet.has(tileKey(t.x, t.y)));
}
/** Two by two, one on each side of the street. */
function sidesOf(line: Point[]): Point[] {
  const own = new Set(streetTiles(line).map((t) => tileKey(t.x, t.y)));
  return line.flatMap((t, i) => {
    if (i % APART && i !== line.length - 1) return [];
    const q = line[i + 1] ?? line[i - 1], [ux, uy] = Math.abs(q.x - t.x) >= Math.abs(q.y - t.y) ? [0, 1] : [1, 0];
    const out = (way: number) => {
      let p = { x: t.x, y: t.y };
      while (own.has(tileKey(p.x + ux * way, p.y + uy * way))) p = { x: p.x + ux * way, y: p.y + uy * way };
      return p;
    };
    return [out(-1), out(1)];
  });
}

export function stepMayor(c: Ctx, dt: number): void {
  const m = c.s.mayor;
  if (!m || m.mode === "off") return;
  const hall = hallOf(c.s, c.rules);
  // no totem: he stands still until there is one
  if (!hall) return;
  if (m.mode === "auto") stepMayorTrade(c, dt), stepMayorGear(c, dt), stepMayorDig(c, dt);
  m.at ??= doorOf(hall);
  m.timer += dt;
  const { job } = m;
  const resting = m.phase === "idle" || m.phase === "home";
  if (m.mode === "auto" && resting && Math.floor(c.s.time / PAVE) !== Math.floor((c.s.time - dt) / PAVE)) paveOne(c);
  switch (m.phase) {
    case "idle":
      if (lateJoin(c, m)) return;
      if (m.mode === "orders" && !m.orders.length || m.timer < LOOK && m.rest) return;
      // the city changed after he was done: what was refused may be possible now
      if (m.rest && cityStamp(c.s) === m.seen) return void (m.timer = 0);
      if (m.rest) m.skipped = [];
      delete m.rest;
      if (m.mode === "auto" && quartersOf(c.s, c.rules).length >= CITY) return void (m.rest = "size", m.seen = cityStamp(c.s), m.timer = 0);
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
    const p = placedOf(c.s, order.id);
    if (!p || !growFree(c, p, MORE)) m.lost = true;
    orderDone(m);
    return next(c, m);
  }
  if (!m.asked && !lateJoin(c, m)) m.asks++, m.asked = true;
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

function work(c: Ctx, m: MayorState, job: Job, dt: number): void {
  switch (m.phase) {
    case "go":
      if (walk(c, m, dt)) turn(m, "stake");
      return;
    case "stake": {
      const to = job.stakes[job.planted];
      if (!to) return turn(m, "road");
      if (!m.route.length && apart(m.at!, to) > 0.1) m.route = wayTo(c, m.at!, to);
      if (!walk(c, m, dt)) return void (m.timer = 0);
      if (m.timer < STAKE) return;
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
  const line = quarter && job.roads.length < WAYS_IN && joinLine(c.s, quarter, c.view);
  if (line) return void (job.roads = [...job.roads, line]);
  if (quarter) growFree(c, quarter, UNITS);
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
  if (!p.built) buildOn(c, p, def, def.seconds * dt / SITE);
  if (p.built) turn(m, "start");
}

/** The first houses are the generator's work, off the page. */
function start(c: Ctx, m: MayorState, job: Job): void {
  const p = placedOf(c.s, job.id!);
  if (!p) return next(c, m);
  if (!p.grow?.grown.length) {
    if (m.timer < LATE) return;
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
