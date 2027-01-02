/**
 * The monorail trains: their way, the signals, their movement (MONORAIL.md). A train holds the tiles from its tail to
 * `clear`, takes the next stretch (up to a signal or its station) at once or not at all, and never goes past `clear`:
 * so no two trains share a tile. In a depot it stands on no tile. No clock, no luck: they move in the order of their number.
 */
import type { Ctx } from "../ctx.ts";
import { serveMono } from "./cargo.ts";
import { nextKey, sections, sidesOf } from "./net.ts";
import { back, lengthOf, tailOf } from "./shape.ts";
import type { Mono, MonoOrder, MonoStation, MonoTrain } from "./types.ts";
import { farEnd, findWay, lineOf, obeys, passable, platform, platformsOf, sideTo } from "./way.ts";

/** Longest step, seconds; acceleration and braking in tiles/s2; speed on climbs. */
const STEP = 0.25, PULL = 1, BRAKE = 2, CLIMB = 0.7;
/** Seconds held before looking for the way again, and before saying it is stuck. */
const AGAIN = 5, STUCK = 45;
/** A head stopped at a signal stays this much before the edge. */
const EPS = 0.001;
/** Tiles from the door of a depot to the end of its line; the cars are seen over the last ones, through the door. */
const SHED = 3, SEEN = 2;

type Track = Mono["track"];

/** The tile under the head (on an edge, the one behind it). */
const headOf = (t: MonoTrain) => Math.min(t.tiles.length - 1, Math.max(0, Math.ceil(t.at - 0.5 - 1e-9)));
const tailIndex = (track: Track, t: MonoTrain) => Math.max(0, Math.floor(tailOf(track, t) + 0.5));

/** The tiles a train holds: under it, and reserved ahead. None in a depot. */
export const holds = (track: Track, t: MonoTrain): string[] => t.tiles.length ? t.tiles.slice(tailIndex(track, t), Math.max(headOf(t), t.clear) + 1) : [];

/** The tiles the other trains hold, each with its train. */
const heldByOthers = (mono: Mono, me: MonoTrain) => new Map(mono.trains.filter((o) => o !== me && o.id !== me.id).flatMap((o) => holds(mono.track, o).map((k): [string, number] => [k, o.id])));

export const lineOfTrain = (mono: Mono, t: MonoTrain) => t.line === undefined ? undefined : mono.lines.find((l) => l.id === t.line);

/** The stop it makes or goes to; none when it is called back, or has no line. */
export function orderOf(mono: Mono, t: MonoTrain): MonoOrder | undefined {
  const orders = t.home ? undefined : lineOfTrain(mono, t)?.orders;
  return orders?.[t.order] ?? orders?.[0];
}

const depotAt = (mono: Mono, key: string) => {
  const id = mono.track[key]?.station, st = id === undefined ? undefined : mono.stations.find((x) => x.id === id);
  return st?.kind === "depot" ? st : undefined;
};
/** The depot the train is going into, its whole way there being its own. */
const entering = (mono: Mono, t: MonoTrain) => {
  const n = t.tiles.length - 1, depot = t.clear === n && n > 0 ? depotAt(mono, t.tiles[n]) : undefined;
  return depot && farEnd(depot, t.tiles[n], sideTo(t.tiles[n], t.tiles[n - 1])) ? depot : undefined;
};
/** Where the head stands when the whole train is in the shed. */
const shedStop = (t: MonoTrain) => t.tiles.length - 0.5 - SHED + lengthOf(t);

/** The farthest its head may go now: for the page, between two steps. */
export const headLimit = (mono: Mono, t: MonoTrain): number => entering(mono, t) ? shedStop(t) : Math.min(t.clear, t.tiles.length - 1) + 0.5;

/** Is the point `s` of its way under the roof of a depot (a car there is not seen)? */
export function inShed(mono: Mono, t: MonoTrain, s: number): boolean {
  if (s < -0.5 || s > t.tiles.length - 0.5) return true;
  const key = t.tiles[Math.max(0, Math.min(t.tiles.length - 1, Math.floor(s + 0.5)))], depot = depotAt(mono, key);
  return !!depot && lineOf(depot).indexOf(key) < SHED - SEEN;
}

/** Would a train be let through this signal now? */
export function signalFree(mono: Mono, key: string): boolean {
  const signal = mono.signals[key];
  if (!signal) return true;
  const next = nextKey(key, signal.side), held = mono.trains.flatMap((t) => holds(mono.track, t));
  if (signal.kind === "path") return !held.includes(next);
  const of = sections(mono), section = of.get(next);
  return !held.some((k) => of.get(k) === section);
}

/** Does the way end at the far end of the station? */
const arrives = (t: MonoTrain, station: MonoStation) => {
  const n = t.tiles.length - 1;
  return n > 0 && farEnd(station, t.tiles[n], sideTo(t.tiles[n], t.tiles[n - 1]));
};

/** Where the head stops at the station: at the end of the platform, or the train in its middle if it is shorter. */
const stationStop = (t: MonoTrain, station: MonoStation) => t.tiles.length - 0.5 - Math.max(EPS, (platform(station) - lengthOf(t)) / 2);

/**
 * Looks for the way again, from the end of what is its own. Standing at a station, or with no way at all ahead,
 * the train may leave by its other end if that is cheaper.
 */
function reroute(mono: Mono, t: MonoTrain, to: MonoStation[]): void {
  const held = heldByOthers(mono, t), head = headOf(t);
  const best = (start: string, prev: string) => to.map((st) => findWay(mono, start, prev, st, held)).reduce((a, b) => (b && (!a || b.cost < a.cost) ? b : a), null);
  const ahead = best(t.tiles[t.clear], t.tiles[t.clear - 1]);
  // still coming out of a depot: it cannot turn back
  const whole = tailOf(mono.track, t) >= -0.5 - EPS && !depotAt(mono, t.tiles[tailIndex(mono.track, t)]);
  if (whole && t.speed === 0 && (!ahead || mono.track[t.tiles[head]]?.station !== undefined)) {
    const tail = tailOf(mono.track, t), body = t.tiles.slice(tailIndex(mono.track, t), head + 1).reverse();
    const behind = body.length > 1 ? best(body[body.length - 1], body[body.length - 2]) : null;
    if (behind && (!ahead || behind.cost < ahead.cost)) {
      Object.assign(t, { tiles: [...body, ...behind.path], at: head - tail, clear: body.length - 1 });
      return;
    }
  }
  t.tiles = [...t.tiles.slice(0, t.clear + 1), ...ahead?.path ?? []];
}

/** Standing with its head at the end of tile `end`, would the train lie on a switch or a crossing it is not on yet? */
function onJunction(track: Track, t: MonoTrain, end: number): boolean {
  const tail = Math.floor(back(track, t.tiles, end + 0.5, lengthOf(t)) + 0.5);
  for (let i = Math.max(t.clear + 1, tail); i <= end; i++) if (sidesOf(track[t.tiles[i]]?.links ?? 0).length > 2) return true;
  return false;
}

/**
 * Takes the way up to the next signal where it may wait without lying on a switch or a crossing, or up to the station:
 * all of it, or nothing. Returns the train in the way, or null.
 */
function extend(mono: Mono, t: MonoTrain): number | null {
  const last = t.tiles.length - 1;
  let end = t.clear + 1;
  while (end < last && (!obeys(mono, t.tiles[end], t.tiles[end + 1]) || onJunction(mono.track, t, end))) end++;
  const held = heldByOthers(mono, t);
  for (const k of t.tiles.slice(t.clear + 1, end + 1)) if (held.has(k)) return held.get(k)!;
  if (obeys(mono, t.tiles[t.clear], t.tiles[t.clear + 1])?.kind === "block") {
    const of = sections(mono), section = of.get(t.tiles[t.clear + 1]);
    for (const [k, by] of held) if (of.get(k) === section) return by;
  }
  t.clear = end;
  return null;
}

/** Do they wait for each other in a ring: `t` for `t.by`, that one for another, back to `t`? */
function ring(mono: Mono, t: MonoTrain): boolean {
  let at: MonoTrain | undefined = t;
  for (let n = 0; at && n <= mono.trains.length; n++) {
    at = at.by === undefined ? undefined : mono.trains.find((x) => x.id === at!.by);
    if (at === t) return true;
  }
  return false;
}

/** In a depot: it leaves when it has a line and its way to the first signal is free. */
function leave(mono: Mono, t: MonoTrain, dt: number): void {
  const order = orderOf(mono, t), station = mono.stations.find((x) => x.id === order?.station), depot = mono.stations.find((x) => x.id === t.depot);
  if (!depot || t.home || t.held || !station || !order) {
    t.waited = 0;
    delete t.by;
    if (t.held) t.why = "held";
    else if (!t.home && !station) t.why = lineOfTrain(mono, t) ? "no_orders" : "no_line";
    else delete t.why;
    return;
  }
  const before = t.waited;
  t.waited += dt;
  // it asks once a second
  if (before > 0 && Math.floor(t.waited) === Math.floor(before)) return;
  const line = lineOf(depot), others = heldByOthers(mono, t), orders = lineOfTrain(mono, t)!.orders;
  const wayTo = (id: number) => platformsOf(mono, id).flatMap((st) => findWay(mono, line[SHED - 1], line[SHED - 2], st, others) ?? []).sort((a, b) => a.cost - b.cost)[0];
  let way = wayTo(order.station);
  // its stop is on the other side of a one-way track: it starts with the first stop it can go to
  for (let n = 1; !way && n < orders.length; n++) {
    const at = (t.order + n) % orders.length;
    if ((way = wayTo(orders[at].station))) t.order = at;
  }
  delete t.by;
  if (!way) return void (t.why = "no_way");
  const go: MonoTrain = { ...t, tiles: [...line.slice(0, SHED), ...way.path], at: SHED - 0.5 - EPS, clear: SHED - 1 }, inTheWay = heldByOthers(mono, t);
  const by = line.map((k) => inTheWay.get(k)).find((x) => x !== undefined) ?? extend(mono, go);
  if (by !== null) return void (t.by = by, t.why = "signal");
  delete t.depot;
  delete t.turn;
  delete t.why;
  Object.assign(t, { tiles: go.tiles, at: go.at, clear: go.clear, waited: 0, waiting: false, speed: 0 });
}

/** Forgets the tiles the tail has left. One stays behind a switch, so that the last car is drawn on its curve. */
function trim(track: Track, t: MonoTrain): void {
  let from = tailIndex(track, t);
  if (from > 0 && sidesOf(track[t.tiles[from]]?.links ?? 0).length > 2 && tailOf(track, t) > from - 0.25) from--;
  if (from <= 0) return;
  t.tiles.splice(0, from);
  t.at -= from;
  t.clear -= from;
}

/** Moves the head towards `stop`, braking to stand there. */
function roll(mono: Mono, t: MonoTrain, stop: number, speed: number, dt: number): void {
  const top = mono.track[t.tiles[headOf(t)]]?.up === undefined ? speed : speed * CLIMB;
  const room = Math.max(0, stop - t.at);
  t.speed = Math.max(0, Math.min(t.speed + PULL * dt, Math.max(top, t.speed - BRAKE * dt), Math.sqrt(2 * BRAKE * room)));
  const step = Math.min(room, t.speed * dt);
  if (room - step < 0.02) {
    t.at = Math.max(t.at, stop);
    t.speed = 0;
  } else t.at += step;
  trim(mono.track, t);
}

/** Cuts the way where the track no longer goes on. False: the track under the train is gone. */
function checkTrack(mono: Mono, t: MonoTrain): boolean {
  const head = headOf(t);
  t.clear = Math.min(t.tiles.length - 1, Math.max(t.clear, head));
  for (let i = tailIndex(mono.track, t); i <= head; i++) {
    const tile = mono.track[t.tiles[i]];
    if (!tile || (i < head && !(tile.links & (1 << sideTo(t.tiles[i], t.tiles[i + 1]))))) return false;
  }
  for (let i = head; i < t.tiles.length - 1; i++) {
    if (passable(mono, t.tiles[i], sideTo(t.tiles[i], t.tiles[i + 1]))) continue;
    t.tiles.length = i + 1;
    t.clear = Math.min(t.clear, i);
    break;
  }
  return true;
}

function stepTrain(c: Ctx, mono: Mono, t: MonoTrain, dt: number): void {
  const speed = c.rules.settings.mono!.speed;
  if (t.depot !== undefined) return leave(mono, t, dt);
  delete t.why;
  if (!t.tiles.length) return;
  if (!checkTrack(mono, t)) {
    t.speed = 0;
    delete t.by;
    t.why = "no_way";
    return;
  }
  const order = orderOf(mono, t), station = mono.stations.find((s) => s.id === order?.station), platforms = platformsOf(mono, order?.station);
  // without a stop to go to: the nearest depot
  const into = entering(mono, t), depots = () => mono.stations.filter((s) => s.kind === "depot");
  const to = into ? [into] : station && !t.turn ? platforms : depots();
  if (!to.length) {
    t.why = lineOfTrain(mono, t) && !t.home ? "no_orders" : "no_line";
    t.waiting = false;
    delete t.by;
    roll(mono, t, t.speed ? t.clear + 0.5 - EPS : t.at, speed, dt);
    return;
  }
  if (t.waiting && (!station || !platforms.some((p) => p.id === mono.track[t.tiles[headOf(t)]].station))) t.waiting = false, t.waited = 0;
  if (t.waiting) {
    delete t.by;
    t.waited += dt;
    const orders = lineOfTrain(mono, t)!.orders, ready = serveMono(c, t, station!, order!, dt);
    if (t.held) t.why = "held";
    else if (ready && orders.length < 2) t.why ??= "no_orders";
    else if (ready) {
      t.waiting = false;
      t.waited = 0;
      t.order = (t.order + 1) % orders.length;
    }
    return;
  }
  const there = () => to.find((st) => arrives(t, st));
  let by: number | null = null;
  if (!t.held && !into) {
    if (!t.waited && !there()) reroute(mono, t, to);
    // near the end of what is its own: the next stretch
    while (t.clear < t.tiles.length - 1 && t.clear + 0.5 - t.at <= (t.speed * t.speed) / (2 * BRAKE) + 1) if ((by = extend(mono, t)) !== null) break;
  }
  const goal = there(), last = !!goal && t.clear === t.tiles.length - 1, shed = goal?.kind === "depot";
  const stop = () => !last ? t.clear + 0.5 - EPS : shed ? shedStop(t) : stationStop(t, goal!);
  roll(mono, t, stop(), speed, dt);
  if (t.speed > 0 || t.at < stop() - 1e-6) {
    t.waited = 0;
    delete t.by;
  } else if (last && shed) {
    delete t.by;
    Object.assign(t, { depot: goal!.id, tiles: [], at: 0, clear: 0, waited: 0, waiting: false });
  } else if (last) {
    delete t.by;
    t.waiting = true;
    t.waited = 0;
    t.tiles.length = headOf(t) + 1;
    t.clear = t.tiles.length - 1;
  } else {
    const before = t.waited;
    t.waited += dt;
    if (by === null) delete t.by;
    else t.by = by;
    const red = t.clear < t.tiles.length - 1;
    t.why = t.held ? "held" : !red ? "no_way" : t.waited >= STUCK || (t.waited >= 2 * AGAIN && ring(mono, t)) ? "stuck" : "signal";
    if (!t.held && Math.floor(t.waited / AGAIN) > Math.floor(before / AGAIN)) {
      reroute(mono, t, to);
      // no way there by either end: it turns round in a depot
      if (t.clear < t.tiles.length - 1 || !station) return;
      if (t.turn) return void delete t.turn;
      reroute(mono, t, depots());
      if (t.clear < t.tiles.length - 1) t.turn = true;
    }
  }
}

export function stepMono(c: Ctx, dt: number): void {
  const before = c.s.mono;
  if (!c.rules.settings.mono || !before?.trains.length) return;
  // replaced, never changed in place; track, signals and stations stay the same objects (cached on)
  const trains = before.trains.map((t): MonoTrain => ({ ...t, tiles: [...t.tiles], cargo: t.cargo.map((x) => ({ ...x })) })).sort((a, b) => a.id - b.id);
  const mono: Mono = { ...before, trains };
  c.s.mono = mono;
  const steps = Math.ceil(dt / STEP);
  for (let i = 0; i < steps; i++) for (const t of trains) stepTrain(c, mono, t, dt / steps);
}
