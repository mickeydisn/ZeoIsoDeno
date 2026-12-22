/**
 * Trains: they follow their schedule with inertia. Signals are automatic: a train reserves the tiles
 * ahead of it, and crosses a junction only when the whole train fits beyond it, so two trains never
 * share a tile and none waits on a crossing. Trains move in the order of their number: no luck.
 */
import type { Ctx } from "./ctx.ts";
import { tileKey } from "./graph.ts";
import { findRoute, junction, type Net, railNet } from "./railNet.ts";
import { isFull, loaded, serve } from "./trainCargo.ts";
import type { Station, Train } from "./trainTypes.ts";

/** Tiles of a locomotive, and of each wagon. */
export const CAR = 2;
export const SPEED = 4;
const PULL = 1, BRAKE = 2;
/** Tiles for one piece of coal. */
const COAL_TILES = 60;
/** Seconds blocked before looking for another way. */
const PATIENCE = 8;

export const lengthOf = (t: { wagons: number }) => CAR * (1 + t.wagons);

/** The tiles a train holds: under it, and reserved ahead. */
export const holds = (t: Train): string[] => t.tiles.slice(Math.max(0, Math.floor(t.at - lengthOf(t))), Math.max(Math.ceil(t.at), t.clear) + 1);

const heldByOthers = (trains: Train[], me: Train) => new Set(trains.filter((o) => o !== me).flatMap(holds));

/** Steps another train means to take the other way round cost a lot: trains turn the same way on a loop. */
function costFor(trains: Train[], me: Train, busy: boolean) {
  const ways = new Set<string>();
  for (const o of trains) if (o !== me) for (let i = Math.max(1, Math.floor(o.at)); i < o.tiles.length; i++) ways.add(`${o.tiles[i]}>${o.tiles[i - 1]}`);
  const held = busy ? heldByOthers(trains, me) : null;
  return (a: string, b: string) => (ways.has(`${a}>${b}`) ? 1000 : 0) + (held?.has(b) ? 200 : 0);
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

/** Reserves ahead as far as the train needs to stop, a junction block at a time. */
function reserve(net: Net, trains: Train[], t: Train): void {
  const held = heldByOthers(trains, t);
  const want = t.at + (t.speed * t.speed) / (2 * BRAKE) + 1.5;
  while (t.clear < t.tiles.length - 1 && t.clear < want) {
    let end = t.clear + 1;
    if (junction(net, t.tiles[end])) {
      // through every junction near, until the whole train is out
      let plain = 0;
      while (end < t.tiles.length - 1 && plain <= lengthOf(t)) plain = junction(net, t.tiles[++end]) ? 0 : plain + 1;
    }
    for (let i = t.clear + 1; i <= end; i++) if (held.has(t.tiles[i]) || !net.has(t.tiles[i])) return;
    t.clear = end;
  }
}

/** Moves the head towards the end of what is reserved. */
function roll(t: Train, dt: number, electric: boolean): void {
  const fuelled = electric || t.coal > 0;
  const top = (fuelled ? SPEED : SPEED / 3) * (t.gas ?? 1);
  const room = Math.max(0, t.clear - t.at);
  t.speed = Math.max(0, Math.min(t.speed + PULL * dt, Math.max(top, t.speed - BRAKE * dt), Math.sqrt(2 * BRAKE * room)));
  const step = Math.min(room, t.speed * dt + (room < 0.05 ? room : 0));
  t.at = room - step < 0.02 ? t.clear : t.at + step;
  if (t.at === t.clear) t.speed = 0;
  if (!electric) t.coal = Math.max(0, t.coal - step / COAL_TILES);
}

function drive(net: Net, trains: Train[], t: Train, dt: number, electric: boolean): void {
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
  roll(t, dt, electric);
}

export function stepTrain(c: Ctx, net: Net, trains: Train[], stations: Station[], t: Train, dt: number): void {
  const electric = holds(t).every((k) => c.s.paths[k] === "erail");
  delete t.why;
  // the rail under it was taken off: it stays there
  if (holds(t).some((k) => !net.has(k))) {
    t.speed = 0;
    t.why = "no_path";
    return;
  }
  if (t.gas !== undefined) return drive(net, trains, t, dt, electric);
  const stop = t.stops[t.stop], station = stations.find((s) => s.id === stop?.station);
  if (!stop || !station) {
    t.why = "no_schedule";
    t.stop = 0;
    t.clear = Math.min(t.clear, Math.ceil(t.at + (t.speed * t.speed) / (2 * BRAKE)));
    return roll(t, dt, electric);
  }
  const goal = tileKey(station.x, station.y);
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
  if (t.tiles[t.tiles.length - 1] !== goal && !route(net, trains, t, goal)) {
    t.why = "no_path";
    return roll(t, dt, electric);
  }
  reserve(net, trains, t);
  roll(t, dt, electric);
  if (t.at >= t.tiles.length - 1) {
    t.waiting = true;
    t.waited = 0;
  } else if (t.speed === 0) {
    t.why = "blocked";
    t.waited += dt;
    if (t.waited > PATIENCE) {
      t.waited = 0;
      route(net, trains, t, goal, true);
    }
  } else t.waited = 0;
  if (!electric && t.coal <= 0) t.why ??= "no_fuel";
}

export function stepTrains(c: Ctx, dt: number): void {
  const rail = c.s.rail;
  if (!rail?.trains.length) return;
  const net = railNet(c.s.paths);
  // replaced, never changed in place: a tick shares the old trains (see clone.ts)
  const trains = rail.trains.map((t) => ({ ...t, tiles: [...t.tiles], cargo: t.cargo.map((x) => ({ ...x })) }));
  for (const t of trains) stepTrain(c, net, trains, rail.stations, t, dt);
  c.s.rail = { stations: rail.stations, trains };
}
