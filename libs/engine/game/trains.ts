/**
 * Trains: they follow their schedule with inertia. Signals are automatic: a train leaves only when its
 * whole way to where it goes is free, so it never stops on the way, on a switch or face to face. A train
 * that stands in the way of the others goes and waits aside. They move in the order of their number: no luck.
 */
import { crosses } from "./viaduct.ts";
import { give } from "./common.ts";
import type { Ctx } from "./ctx.ts";
import { townTransport } from "./townTransport.ts";
import { tileKey } from "./graph.ts";
import { powerAt } from "./power.ts";
import { findRoute, junction, type Net, railNet } from "./railNet.ts";
import { isFull, loaded, serve } from "./trainCargo.ts";
import { stepAside } from "./trainAside.ts";
import { TRAIN_COSTS } from "./trainActions.ts";
import type { Station, Train } from "./trainTypes.ts";

/**
 * Tiles of one slot of a train: the engine, its tender (coal only), then each wagon. A game whose trains are
 * drawn bigger says more in `settings.carTiles`: each train then carries its own (`Train.car`).
 */
export const CAR = 2;
export const SPEED = 4;
const PULL = 1, BRAKE = 2;
/** An electric locomotive with current is this much quicker; without, it only creeps (its battery). */
export const ELECTRIC_SPEED = 1.5, CREEP = 0.2;
/** Tiles for one piece of coal. */
const COAL_TILES = 60;
/** Seconds blocked before looking for another way. */
const PATIENCE = 8;
/** Seconds a train that stepped aside stays there, and seconds stuck before saying a track is missing. */
const REST = 10, STUCK = 45;

export const lengthOf = (t: { wagons: number; car?: number }) => (t.car ?? CAR) * (2 + t.wagons);

/** The tiles a train holds: under it, and reserved ahead. */
export const holds = (t: Train): string[] => t.tiles.slice(Math.max(0, Math.floor(t.at - lengthOf(t))), Math.max(Math.ceil(t.at), t.clear) + 1);

const heldByOthers = (trains: Train[], me: Train) => new Set(trains.filter((o) => o !== me).flatMap(holds));

/** Steps into a tile another train holds cost a lot: the way goes round it when it can. */
function costFor(trains: Train[], me: Train, busy: boolean) {
  const held = busy ? heldByOthers(trains, me) : null;
  return (_: string, b: string) => (held?.has(b) ? 200 : 0);
}

/**
 * Sets the way to `goal` from where the train is. At the end of a line (no way ahead) it turns round:
 * the tail becomes the head. False: no way.
 */
export function route(net: Net, trains: Train[], t: Train, goal: string, busy = false): boolean {
  const L = lengthOf(t), head = Math.ceil(Math.max(t.at, t.clear));
  const body = t.tiles.slice(Math.floor(t.at - L), head + 1), at = L + (t.at - Math.floor(t.at));
  if (body[head - Math.floor(t.at - L)] === goal && t.at >= head) return true;
  const cost = costFor(trains, t, busy);
  const ahead = findRoute(net, body[body.length - 2], body[body.length - 1], goal, cost);
  if (ahead) {
    Object.assign(t, { tiles: [...body, ...ahead], at, clear: body.length - 1 });
    return true;
  }
  if (t.speed > 0) return false;
  const back = body.slice(0, L + 1).reverse();
  if (back[back.length - 1] === goal) {
    Object.assign(t, { tiles: back, at: L, clear: L });
    return true;
  }
  const other = findRoute(net, back[back.length - 2], back[back.length - 1], goal, cost);
  if (!other) return false;
  Object.assign(t, { tiles: [...back, ...other], at: L, clear: L });
  return true;
}

/** By hand: reserves the tiles just ahead, as far as the train needs to stop. */
function reserve(net: Net, trains: Train[], t: Train): void {
  const held = heldByOthers(trains, t);
  const want = t.at + (t.speed * t.speed) / (2 * BRAKE) + 1.5;
  while (t.clear < t.tiles.length - 1 && t.clear < want && !held.has(t.tiles[t.clear + 1]) && net.has(t.tiles[t.clear + 1])) t.clear++;
}

/** Reserves the whole way at once, or nothing. */
function reserveAll(net: Net, trains: Train[], t: Train): boolean {
  const held = heldByOthers(trains, t);
  for (let i = t.clear + 1; i < t.tiles.length; i++) if (held.has(t.tiles[i]) || !net.has(t.tiles[i])) return false;
  t.clear = t.tiles.length - 1;
  return true;
}

/** Moves the head towards the end of what is reserved. */
function roll(t: Train, dt: number, electric: boolean, swift = 1): void {
  // `electric`: it runs without coal (on electric rail; an electric locomotive also needs current)
  const fuelled = electric || (!t.electric && t.coal > 0);
  const top = (t.electric ? SPEED * (fuelled ? ELECTRIC_SPEED : CREEP) : fuelled ? SPEED : SPEED / 3) * (t.gas ?? 1) * swift;
  const room = Math.max(0, t.clear - t.at);
  t.speed = Math.max(0, Math.min(t.speed + PULL * dt, Math.max(top, t.speed - BRAKE * dt), Math.sqrt(2 * BRAKE * room)));
  const step = Math.min(room, t.speed * dt + (room < 0.05 ? room : 0));
  t.at = room - step < 0.02 ? t.clear : t.at + step;
  if (t.at === t.clear) t.speed = 0;
  if (!electric && !t.electric) t.coal = Math.max(0, t.coal - step / COAL_TILES);
}

function drive(net: Net, trains: Train[], t: Train, dt: number, electric: boolean, swift: number): void {
  // by hand: the way goes on, straight first
  while (t.tiles.length - 1 < t.at + 12) {
    const head = t.tiles[t.tiles.length - 1], prev = t.tiles[t.tiles.length - 2];
    const ways = (net.get(head) ?? []).filter((n) => n !== prev);
    const [hx, hy] = head.split(",").map(Number), [px, py] = prev.split(",").map(Number);
    const next = ways.find((n) => n === tileKey(2 * hx - px, 2 * hy - py)) ?? ways[0];
    if (!next) break;
    t.tiles.push(next);
  }
  reserve(net, trains, t);
  roll(t, dt, electric, swift);
}

export function stepTrain(c: Ctx, net: Net, trains: Train[], stations: Station[], t: Train, dt: number): void {
  const wire = holds(t).every((k) => c.s.paths[k] === "erail");
  // the current of an electric locomotive: the line along the rail, fed at one of the stations at least
  const electric = wire && (!t.electric || stations.some((s) => powerAt(c.s, c.rules, s) > 0));
  // its way goes over the great viaduct
  const swift = 1 + (crosses(c.s, t) ? c.rules.settings.viaduct?.trains ?? 0 : 0);
  delete t.why;
  // the rail under it was taken off: it stays there
  if (holds(t).some((k) => !net.has(k))) {
    t.speed = 0;
    t.why = "no_path";
    return;
  }
  if (t.gas !== undefined) return drive(net, trains, t, dt, electric, swift);
  const stop = t.stops[t.stop], station = stations.find((s) => s.id === stop?.station);
  if (!stop || !station) {
    t.why = "no_schedule";
    t.stop = 0;
    t.clear = Math.min(t.clear, Math.ceil(t.at + (t.speed * t.speed) / (2 * BRAKE)));
    return roll(t, dt, electric, swift);
  }
  if (t.waiting) {
    t.waited += dt;
    serve(c, t, station, stop.until, dt);
    const done = stop.until === "full" ? isFull(t) : stop.until === "empty" ? loaded(t) === 0 : t.waited >= (stop.seconds ?? 10);
    if (!done || t.stops.length < 2) return;
    t.waiting = false;
    t.waited = 0;
    t.stop = (t.stop + 1) % t.stops.length;
    return;
  }
  // resting aside
  if (t.waited < 0) {
    t.waited = Math.min(0, t.waited + dt);
    return;
  }
  const goal = t.aside ?? tileKey(station.x, station.y);
  // under way: the whole way is already its own
  if (t.clear <= t.at && (t.tiles[t.tiles.length - 1] !== goal || t.clear < t.tiles.length - 1)) {
    if (!route(net, trains, t, goal, true)) {
      delete t.aside;
      t.why = "no_path";
      return roll(t, dt, electric, swift);
    }
    if (!reserveAll(net, trains, t)) {
      t.why = "blocked";
      t.waited += dt;
      t.stuck = (t.stuck ?? 0) + dt;
      if (t.stuck > STUCK) t.why = "deadlock";
      if (t.waited < PATIENCE) return;
      t.waited = 0;
      stepAside(net, trains, stations, t);
      return;
    }
    t.waited = 0;
    delete t.stuck;
  }
  roll(t, dt, electric, swift);
  if (t.at >= t.tiles.length - 1) {
    if (t.aside) delete t.aside, t.waited = -REST;
    else t.waiting = true, t.waited = 0;
  }
  if (!electric && !t.electric && t.coal <= 0) t.why ??= "no_fuel";
  if (!electric && t.electric) t.why ??= "no_current";
}

/**
 * A train of an older save has no track behind it for its tender, or for longer cars: it takes some behind,
 * else ahead; longer cars wait while others are in the way (`STUCK` at most); with no room at all, its
 * last wagon goes back to the reserves.
 */
function fit(c: Ctx, net: Net, trains: Train[], t: Train, dt: number): void {
  const long = (t.car ?? CAR) > CAR;
  while (t.at < lengthOf(t)) {
    const held = heldByOthers(trains, t);
    const free = (k: string) => !held.has(k) && !t.tiles.includes(k);
    const back = (net.get(t.tiles[0]) ?? []).find(free);
    const end = t.tiles.length - 1, on = (net.get(t.tiles[end]) ?? []).find(free);
    if (back) {
      t.tiles.unshift(back);
      t.at++;
      t.clear++;
    } else if (t.at + 1 <= end && !(long && held.has(t.tiles[Math.ceil(t.at + 1)]))) {
      t.at++;
      t.clear = Math.max(t.clear, Math.ceil(t.at));
    } else if (on) t.tiles.push(on);
    else if (long && (t.stuck ?? 0) < STUCK && [t.tiles[0], t.tiles[end]].some((k) => (net.get(k) ?? []).some((n) => held.has(n)))) {
      // another train is in the way: it may leave
      t.stuck = (t.stuck ?? 0) + dt;
      t.why = "blocked";
      return;
    } else if (t.wagons > 0) {
      const load = t.cargo.length === t.wagons ? t.cargo.pop() : undefined;
      for (const st of [...TRAIN_COSTS.wagon, ...(load ? [load] : [])]) give(c, st.id, st.n);
      t.wagons--;
    } else return;
  }
}

export function stepTrains(c: Ctx, dt: number): void {
  const rail = c.s.rail;
  if (!townTransport(c.rules) || !rail?.trains.length) return;
  const net = railNet(c.s.paths);
  // replaced, never changed in place: a tick shares the old trains (see clone.ts); their slot is the rules'
  const slot = c.rules.settings.carTiles ?? CAR;
  const trains = rail.trains.map(({ car: _, ...t }): Train => ({ ...t, ...(slot === CAR ? {} : { car: slot }), tiles: [...t.tiles], cargo: t.cargo.map((x) => ({ ...x })) }));
  for (const t of trains) {
    fit(c, net, trains, t, dt);
    if (t.at >= lengthOf(t)) stepTrain(c, net, trains, rail.stations, t, dt);
  }
  c.s.rail = { stations: rail.stations, trains };
}
