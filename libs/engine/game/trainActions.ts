/** The action `rail`: stations, trains, schedules, driving. And what a save keeps of them. */
import type { Ctx } from "./ctx.ts";
import { townTransport } from "./townTransport.ts";
import { tileKey } from "./graph.ts";
import { connected, type Net, railNet, xyOf } from "./railNet.ts";
import { nameOf, unlockOf } from "./rules.ts";
import { add } from "./inventory.ts";
import { lacking, spend, toReserves } from "./stock.ts";
import { CAR, holds, lengthOf } from "./trains.ts";
import type { Rail, RailOp, Station, Train } from "./trainTypes.ts";
import type { GameState, Rules, Stack, Why } from "./types.ts";

/** The age of the first locomotive (steam). */
export const TRAIN_AGE = 6;
export const MAX_WAGONS = 4;
/** The age of the electric locomotive. */
export const ELECTRIC_AGE = 7;
/** What the electric locomotive costs (the steam one: `TRAIN_COSTS.loco`). */
export const ELECTRIC_COST: Stack[] = [{ id: "steel", n: 14 }, { id: "wire", n: 10 }];
export const TRAIN_COSTS: Record<"station" | "loco" | "wagon", Stack[]> = {
  station: [{ id: "wood", n: 10 }, { id: "iron_ingot", n: 2 }],
  loco: [{ id: "iron_ingot", n: 12 }],
  wagon: [{ id: "iron_ingot", n: 6 }],
};
const NAMES = ["La Mine", "Le Bourg", "Les Forges", "Le Port", "La Colline", "Les Champs", "Le Moulin", "La Gare"];

/** A line with two ends and nothing else: no place to pass. */
function alone(net: Net, head: string): boolean {
  const line = [...connected(net, head)];
  return line.every((k) => net.get(k)!.length <= 2) && line.some((k) => net.get(k)!.length < 2);
}

/** Room behind `head`, along the rails: the tiles from the tail to the head, or null. */
export function lay(net: Net, head: string, length: number, taken: Set<string>): string[] | null {
  const walk = (body: string[]): string[] | null => {
    if (body.length > length) return body;
    for (const n of net.get(body[0]) ?? []) {
      if (body.includes(n) || taken.has(n)) continue;
      const got = walk([n, ...body]);
      if (got) return got;
    }
    return null;
  };
  return net.has(head) && !taken.has(head) ? walk([head]) : null;
}

function pay(c: Ctx, cost: Stack[]): Why | null {
  const miss = lacking(c, cost);
  if (miss) return { code: "not_enough", vars: { item: nameOf(c.rules, miss.id), need: miss.need, have: miss.have } };
  spend(c, cost);
  return null;
}

const priceOf = (wagons: number, electric = false): Stack[] => [...(electric ? ELECTRIC_COST : TRAIN_COSTS.loco), ...TRAIN_COSTS.wagon.map((x) => ({ id: x.id, n: x.n * wagons }))].reduce<Stack[]>((all, x) => {
  const same = all.find((y) => y.id === x.id);
  if (same) same.n += x.n;
  else all.push({ ...x });
  return all;
}, []);

/** Gives back what was paid and what was carried: the bag, then the reserves (nothing is counted as made). */
function refund(c: Ctx, goods: Stack[]): Why | null {
  for (const st of goods) {
    if (st.n <= 0) continue;
    const r = add(c.s.inventory, c.rules.items, st.id, st.n);
    c.s.inventory = r.inv;
    if (r.left > 0 && toReserves(c, st.id, r.left) < r.left) return { code: "bag_full" };
  }
  return null;
}

/** Why trains are not open yet, or null. */
export function railClosed(s: GameState, rules: Rules): Why | null {
  if (!townTransport(rules)) return { code: "unknown" };
  if (s.age < TRAIN_AGE) return { code: "age_low", vars: { build: "Train" } };
  const needs = rules.settings.pathKinds.rail?.needs;
  return needs && !s.unlocks.includes(needs) ? { code: "needs_first", vars: { name: "Train", need: unlockOf(rules, needs)?.name ?? needs } } : null;
}

export function railAction(c: Ctx, a: RailOp): Why | null {
  const { s, rules } = c, rail: Rail = structuredClone(s.rail ?? { stations: [], trains: [] });
  const closed = a.op === "station" || a.op === "train" ? railClosed(s, rules) : null;
  if (closed) return closed;
  if (!townTransport(rules) && (a.op === "schedule" || a.op === "drive")) return { code: "unknown" };
  const net = railNet(s.paths), unknown = { code: "unknown" };
  const nextId = 1 + Math.max(0, ...rail.stations.map((x) => x.id), ...rail.trains.map((x) => x.id));
  const train = "id" in a ? rail.trains.find((t) => t.id === a.id) : undefined;
  if (a.op === "station") {
    const k = tileKey(a.x, a.y);
    if (!net.has(k)) return { code: "need_rail" };
    if (s.ramps?.[k]) return { code: "need_rail" }; // a station stands on the level
    if (rail.stations.some((x) => x.x === a.x && x.y === a.y)) return unknown;
    const no = pay(c, TRAIN_COSTS.station);
    if (no) return no;
    const name = a.name?.trim().slice(0, 24) || NAMES[rail.stations.length % NAMES.length];
    rail.stations.push({ id: nextId, name, x: a.x, y: a.y });
  } else if (a.op === "removeStation") {
    if (!rail.stations.some((x) => x.id === a.id)) return unknown;
    const no = refund(c, TRAIN_COSTS.station);
    if (no) return no;
    rail.stations = rail.stations.filter((x) => x.id !== a.id);
    for (const t of rail.trains) Object.assign(t, { stops: t.stops.filter((x) => x.station !== a.id), stop: 0, waiting: false });
  } else if (a.op === "train") {
    const st = rail.stations.find((x) => x.id === a.station), wagons = Math.floor(a.wagons);
    if (!st || !(wagons >= 0 && wagons <= MAX_WAGONS)) return unknown;
    const head = tileKey(st.x, st.y);
    const slot = c.rules.settings.carTiles ?? CAR, car = slot === CAR ? {} : { car: slot };
    const tiles = lay(net, head, lengthOf({ wagons, ...car }), new Set(rail.trains.flatMap(holds)));
    if (!tiles) return { code: "train_room" };
    // one single track, no loop and no switch: two trains could never pass each other
    if (alone(net, head) && rail.trains.some((t) => t.tiles.some((k) => connected(net, head).has(k)))) return { code: "need_loop" };
    // a line half full could lock itself
    const line = connected(net, head);
    const used = rail.trains.filter((t) => t.tiles.some((k) => line.has(k))).reduce((n, t) => n + lengthOf(t), 0);
    if (rail.trains.length && used + lengthOf({ wagons, ...car }) > line.size / 2) return { code: "line_full" };
    const electric = a.electric === true;
    if (electric && s.age < ELECTRIC_AGE) return { code: "age_low", vars: { build: "Locomotive électrique" } };
    const no = pay(c, priceOf(wagons, electric));
    if (no) return no;
    const at = tiles.length - 1;
    rail.trains.push({ id: nextId, wagons, tiles, at, clear: at, speed: 0, cargo: [], coal: 0, stops: [], stop: 0, waiting: false, waited: 0, acc: 0, ...car, ...(electric ? { electric } : {}) });
  } else if (!train) {
    return unknown;
  } else if (a.op === "removeTrain") {
    const no = refund(c, [...priceOf(train.wagons, train.electric), { id: "coal", n: Math.floor(train.coal) }, ...train.cargo]);
    if (no) return no;
    rail.trains = rail.trains.filter((t) => t !== train);
  } else if (a.op === "schedule") {
    const ok = Array.isArray(a.stops) && a.stops.length <= 8 && a.stops.every((x) => rail.stations.some((y) => y.id === x.station) && ["full", "empty", "time"].includes(x.until));
    if (!ok) return unknown;
    Object.assign(train, { stops: a.stops.map((x) => ({ ...x })), stop: 0, waiting: false, waited: 0 });
    // already standing at the first stop: it is served at once
    const first = rail.stations.find((x) => x.id === a.stops[0]?.station);
    if (first && train.speed === 0 && train.tiles[Math.round(train.at)] === tileKey(first.x, first.y)) {
      train.tiles = train.tiles.slice(0, Math.round(train.at) + 1);
      train.clear = train.tiles.length - 1;
      train.waiting = true;
    }
  } else if (a.gas === null) {
    delete train.gas;
    train.waiting = false;
  } else {
    train.gas = Math.max(0, Math.min(1, a.gas));
  }
  s.rail = rail;
  return null;
}

/** The rail of a save: what does not hold together is forgotten. */
export function cleanRail(r: unknown): Rail {
  const raw = (r ?? {}) as Partial<Rail>;
  const num = (n: unknown) => typeof n === "number" && Number.isFinite(n);
  const stations = (Array.isArray(raw.stations) ? raw.stations : []).filter((x: Station) => num(x?.id) && num(x.x) && num(x.y) && typeof x.name === "string");
  const trains = (Array.isArray(raw.trains) ? raw.trains : []).filter((t: Train) =>
    num(t?.id) && num(t.wagons) && num(t.at) && num(t.clear) && num(t.speed) && num(t.coal) && Array.isArray(t.tiles) && t.tiles.every((k) => typeof k === "string" && Number.isFinite(xyOf(k).y)) &&
    t.at >= 0 && t.at < t.tiles.length && Array.isArray(t.cargo) && Array.isArray(t.stops)
  );
  return { stations, trains };
}
