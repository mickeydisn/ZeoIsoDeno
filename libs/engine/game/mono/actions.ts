/** The action `mono`: track, signals, stations, trains and their orders. Always on a copy of the monorail. */
import type { Ctx } from "../ctx.ts";
import { clearGround } from "../land/clearing.ts";
import type { GameState, Stack, Why } from "../types.ts";
import { bill, eraseTrack, heldTiles, layTrack, pay, refund, removeTiles } from "./lay.ts";
import { depotSpot, monoClosed } from "./look.ts";
import { spotFor } from "./outpostSpot.ts";
import { DECK_LEVELS, opposite, sidesOf, stationCells } from "./net.ts";
import { holds } from "./run.ts";
import { isOrder } from "./save.ts";
import { moveGround } from "./earth.ts";
import { giveBack } from "../land/gradeEarth.ts";
import { frontOf, yardSpot } from "./yard.ts";
import { LINE_COLOURS, type Mono, type MonoLine, type MonoOp, type MonoOrder, type MonoSignal, type MonoStation, type MonoTrain, ANY, PLACES } from "./types.ts";
import { lineOf, platformsOf } from "./way.ts";

export { cleanMono } from "./save.ts";

const NAMES = ["La Mine", "Le Bourg", "Les Forges", "Le Port", "La Colline", "Les Champs", "Le Moulin", "La Gare"];
const UNKNOWN: Why = { code: "unknown" };
const label = (name: unknown) => (typeof name === "string" ? name.trim().slice(0, 24) : "");
const empty = (): Mono => ({ track: {}, signals: {}, stations: [], trains: [], lines: [] });
const nextId = (m: Mono) => 1 + Math.max(0, ...m.stations.map((x) => x.id), ...m.trains.map((x) => x.id), ...m.lines.map((x) => x.id));

function signal(c: Ctx, mono: Mono, key: string, to: MonoSignal | null): Why | null {
  const set = c.rules.settings.mono!, tile = mono.track[key], had = mono.signals[key];
  if (to === null) {
    if (!had) return UNKNOWN;
    delete mono.signals[key];
    return refund(c, set.signal);
  }
  if (!tile) return { code: "mono_signal_place" };
  if (tile.station !== undefined) return { code: "mono_in_station" };
  if (tile.up !== undefined || sidesOf(tile.links).length !== 2 || !sidesOf(tile.links).includes(to.side)) return { code: "mono_signal_place" };
  if (to.kind !== "block" && to.kind !== "path") return UNKNOWN;
  const no = had ? null : pay(c, set.signal);
  if (no) return no;
  mono.signals[key] = { side: to.side, kind: to.kind, ...(to.both === true ? { both: true as const } : {}) };
  return null;
}

function station(c: Ctx, mono: Mono, a: Extract<MonoOp, { op: "station" }>): Why | null {
  const yard = a.two === true ? yardSpot(c.s, c.rules, c.view, a.of, a.x, a.y, a.turn, a.village) : null;
  if (yard && "code" in yard) return yard;
  const at = yard ?? spotFor(c.s, c.rules, c.view, a.of, a.x, a.y, a.turn, a.village);
  if ("code" in at) return at;
  const set = c.rules.settings.mono!, { kind, level } = at, village = a.village === undefined ? {} : { village: a.village };
  const name = label(a.name) || label(c.rules.neighbours?.find((v) => v.id === a.village)?.name) || freeStation(mono);
  const unpaid = pay(c, bill([set[kind], yard ? 2 : 1]));
  if (unpaid) return unpaid;
  const front = yard && frontOf(c.s, c.rules, c.view, yard, kind, level);
  const first = build(c, mono, { kind, name, of: a.of, ...village, x: a.x, y: a.y, turn: a.turn }, level);
  if (!yard) return null;
  build(c, mono, { kind, name, of: a.of, ...village, ...yard.halls[1], with: first }, level);
  moveGround(c, mono, front!);
  const no = layTrack(c, mono, yard.steps.map(({ key, tile }) => ({ key, tile: { ...mono.track[key], ...tile } })));
  return no ?? signals(c, mono, yard.signals);
}

const freeStation = (mono: Mono) => NAMES.find((n) => !mono.stations.some((s) => s.name === n)) ?? freeName("Gare", mono.stations);

/** Puts a station or a depot on the map, with its line, on ground made flat. */
function build(c: Ctx, mono: Mono, of: Omit<MonoStation, "id" | "level">, level: number): number {
  const id = nextId(mono), cells = stationCells(of.kind, of.x, of.y, of.turn), st: MonoStation = { id, ...of, level };
  const line = lineOf(st), h = st.kind === "depot" ? level : level + DECK_LEVELS;
  line.forEach((k, i) => {
    const links = (i < line.length - 1 ? 1 << st.turn : 0) | (i > 0 ? 1 << opposite(st.turn) : 0);
    mono.track[k] = { h, links, station: id };
  });
  mono.stations.push(st);
  moveGround(c, mono, new Map(cells.map((q) => [`${q.x},${q.y}`, level])));
  clearGround(c.s, c.view, cells);
  return id;
}

function depot(c: Ctx, mono: Mono, a: Extract<MonoOp, { op: "depot" }>): Why | null {
  const at = depotSpot(c.s, c.rules, c.view, a.x, a.y, a.turn), no = "code" in at ? at : pay(c, c.rules.settings.mono!.depot);
  if (no || "code" in at) return no;
  build(c, mono, { kind: "depot", name: label(a.name) || freeName("Dépôt", mono.stations), of: 0, x: a.x, y: a.y, turn: a.turn }, at.level);
  return null;
}

/** "Train 1", "Train 2"...: the first not taken. */
function freeName(what: string, among: { name: string }[]): string {
  const names = new Set(among.map((x) => x.name));
  let n = 1;
  while (names.has(`${what} ${n}`)) n++;
  return `${what} ${n}`;
}

/** The stops of a line change: its trains keep going to the station they were bound for, if it is still served. */
function setOrders(mono: Mono, line: MonoLine, orders: MonoOrder[]): void {
  const had = line.orders;
  mono.lines = mono.lines.map((l) => (l.id === line.id ? { ...l, orders } : l));
  mono.trains = mono.trains.map((t) => {
    if (t.line !== line.id) return t;
    const to = had[t.order]?.station, same = orders[t.order]?.station === to ? t.order : orders.findIndex((o) => o.station === to);
    return { ...t, order: Math.max(0, same), ...(same < 0 ? { waiting: false, waited: 0 } : {}) };
  });
}

/** The stops at stations that are gone are dropped. */
function dropOrders(mono: Mono, gone: Set<number>): void {
  for (const l of mono.lines) if (l.orders.some((o) => gone.has(o.station))) setOrders(mono, l, l.orders.filter((o) => !gone.has(o.station)));
}

function removeStation(c: Ctx, mono: Mono, id: number): Why | null {
  const st = mono.stations.find((x) => x.id === id), set = c.rules.settings.mono!;
  if (!st) return UNKNOWN;
  if (mono.trains.some((t) => t.depot === id)) return { code: "mono_depot_used" };
  // a station goes with its second platform, which may go alone
  const gone = platformsOf(mono, id), line = gone.flatMap(lineOf), held = heldTiles(mono);
  if (line.some((k) => held.has(k))) return { code: "mono_train_here" };
  const signals = removeTiles(mono, line);
  mono.stations = mono.stations.filter((x) => !gone.includes(x));
  dropOrders(mono, new Set([id]));
  return refund(c, bill([set[st.kind], gone.length], [set.signal, signals]));
}

const priceOf = (c: Ctx, wagons: number): Stack[] => bill([c.rules.settings.mono!.train, 1], [c.rules.settings.mono!.wagon, wagons]);
const wagonsOk = (c: Ctx, n: number) => Number.isInteger(n) && n >= 0 && n <= c.rules.settings.mono!.maxWagons;

/** A new train stands in its depot, and leaves it as soon as it has a line. */
function train(c: Ctx, mono: Mono, a: Extract<MonoOp, { op: "train" }>): Why | null {
  if (!mono.stations.some((x) => x.id === a.depot && x.kind === "depot") || !wagonsOk(c, a.wagons)) return UNKNOWN;
  if (a.line !== undefined && !mono.lines.some((l) => l.id === a.line)) return UNKNOWN;
  const no = pay(c, priceOf(c, a.wagons));
  if (no) return no;
  mono.trains.push({
    id: nextId(mono), name: freeName("Train", mono.trains), wagons: a.wagons, ...(a.line === undefined ? {} : { line: a.line }), depot: a.depot,
    tiles: [], at: 0, clear: 0, speed: 0, cargo: [], order: 0, waiting: false, waited: 0, acc: 0,
  });
  return null;
}

function onTrain(c: Ctx, mono: Mono, t: MonoTrain, a: Extract<MonoOp, { op: "removeTrain" | "wagons" | "assign" | "home" | "hold" }>): Why | null {
  if (a.op === "removeTrain") {
    mono.trains = mono.trains.filter((x) => x !== t);
    return refund(c, [...priceOf(c, t.wagons), ...t.cargo]);
  }
  if (a.op === "wagons") {
    if (!wagonsOk(c, a.wagons)) return UNKNOWN;
    if (t.depot === undefined) return { code: "mono_in_depot" };
    const more = a.wagons - t.wagons, price = bill([c.rules.settings.mono!.wagon, Math.abs(more)]);
    // the load of the wagons taken off comes back too
    const no = more > 0 ? pay(c, price) : refund(c, [...price, ...t.cargo.slice(a.wagons * PLACES)]);
    if (no) return no;
    t.wagons = a.wagons;
    t.cargo = t.cargo.slice(0, a.wagons * PLACES);
    return null;
  }
  if (a.op === "hold" || a.op === "home") {
    if ((a.op === "hold" ? a.held : a.home) === true) t[a.op === "hold" ? "held" : "home"] = true;
    else delete t[a.op === "hold" ? "held" : "home"];
    // it looks for its way again at once
    if (a.op === "home") Object.assign(t, { waiting: false, waited: 0 });
    return null;
  }
  if (a.line !== null && !mono.lines.some((l) => l.id === a.line)) return UNKNOWN;
  if (a.line === null) delete t.line;
  else t.line = a.line;
  delete t.home;
  Object.assign(t, { order: 0, waiting: false, waited: 0 });
  return null;
}

/** The stops as asked, copied; null: something is wrong in them. */
function ordersFrom(c: Ctx, mono: Mono, list: MonoOrder[]): MonoOrder[] | null {
  const ok = Array.isArray(list) && list.length <= 12 && list.every((o) =>
    isOrder(o) && mono.stations.some((s) => s.id === o.station && s.kind !== "depot" && s.with === undefined) && (!Array.isArray(o.take) || o.take.length <= PLACES * c.rules.settings.mono!.maxWagons && o.take.every((i) => i === ANY || c.rules.items.some((x) => x.id === i)))
  );
  return ok ? list.map((o) => ({ station: o.station, take: Array.isArray(o.take) ? [...o.take] : o.take, drop: o.drop, until: o.until, ...(o.seconds === undefined ? {} : { seconds: o.seconds }) })) : null;
}

function onLine(c: Ctx, mono: Mono, a: Extract<MonoOp, { op: "newLine" | "removeLine" | "orders" }>): Why | null {
  if (a.op === "newLine") {
    const orders = ordersFrom(c, mono, a.orders ?? []), used = mono.lines.map((l) => l.colour);
    if (!orders || mono.lines.length >= 40) return UNKNOWN;
    const colour = Array.from({ length: LINE_COLOURS }, (_, i) => i).find((i) => !used.includes(i)) ?? mono.lines.length % LINE_COLOURS;
    mono.lines.push({ id: nextId(mono), name: label(a.name) || freeName("Ligne", mono.lines), colour, orders });
    return null;
  }
  const line = mono.lines.find((l) => l.id === a.id);
  if (!line) return UNKNOWN;
  if (a.op === "removeLine") {
    mono.lines = mono.lines.filter((l) => l !== line);
    for (const t of mono.trains) if (t.line === line.id) delete t.line, Object.assign(t, { order: 0, waiting: false, waited: 0 });
    return null;
  }
  const orders = ordersFrom(c, mono, a.orders);
  if (!orders) return UNKNOWN;
  setOrders(mono, line, orders);
  return null;
}

function signals(c: Ctx, mono: Mono, set: { key: string; signal: MonoSignal }[]): Why | null {
  if (!Array.isArray(set) || !set.length || set.length > 100) return UNKNOWN;
  for (const x of set) {
    const no = x?.signal ? signal(c, mono, x.key, x.signal) : UNKNOWN;
    if (no) return no;
  }
  return null;
}

function apply(c: Ctx, mono: Mono, a: MonoOp): Why | null {
  if (a.op === "track") return layTrack(c, mono, a.steps);
  if (a.op === "erase") return eraseTrack(c, mono, a.tiles);
  if (a.op === "signal") return signal(c, mono, a.key, a.signal);
  if (a.op === "signals") return signals(c, mono, a.set);
  if (a.op === "station") return station(c, mono, a);
  if (a.op === "depot") return depot(c, mono, a);
  if (a.op === "removeStation") return removeStation(c, mono, a.id);
  if (a.op === "train") return train(c, mono, a);
  if (a.op === "newLine" || a.op === "removeLine" || a.op === "orders") return onLine(c, mono, a);
  if (a.op === "rename") {
    const name = label(a.name), found = (a.what === "station" ? mono.stations : a.what === "line" ? mono.lines : mono.trains).find((x) => x.id === a.id);
    if (!found || !name) return UNKNOWN;
    found.name = name;
    return null;
  }
  const t = mono.trains.find((x) => x.id === a.id);
  return t ? onTrain(c, mono, t, a) : UNKNOWN;
}

export function monoAction(c: Ctx, op: MonoOp): Why | null {
  if (!c.rules.settings.mono) return UNKNOWN;
  const builds = op.op === "track" || op.op === "station" || op.op === "depot" || op.op === "train" || op.op === "signals" || (op.op === "signal" && op.signal !== null);
  const closed = builds ? monoClosed(c.s, c.rules) : null;
  if (closed) return closed;
  const mono = structuredClone(c.s.mono ?? empty());
  const no = apply(c, mono, op);
  if (no) return no;
  c.s.mono = mono;
  if (op.op === "erase" && op.earth?.every(([x, y]) => Number.isInteger(x) && Number.isInteger(y))) giveBack(c.s, op.earth);
  return no;
}

/** The price of the stations of a quarter, given back when it is demolished. */
export function refundStations(c: Ctx, id: number): void {
  const set = c.rules.settings.mono;
  if (set) refund(c, bill(...(c.s.mono?.stations ?? []).filter((s) => s.of === id).map((s): [Stack[], number] => [set[s.kind], 1])));
}

/** The quarter `id` is demolished: its stations go with it (a tile under a train stays, as plain line). */
export function dropQuarter(state: GameState, id: number): void {
  const gone = state.mono?.stations.filter((s) => s.of === id) ?? [];
  if (!gone.length) return;
  const mono = structuredClone(state.mono!), ids = new Set(gone.map((s) => s.id));
  const line = gone.flatMap(lineOf), held = new Set(mono.trains.flatMap((t) => holds(mono.track, t)));
  for (const k of line) if (held.has(k) && mono.track[k]) delete mono.track[k].station;
  removeTiles(mono, line.filter((k) => !held.has(k)));
  mono.stations = mono.stations.filter((s) => !ids.has(s.id));
  dropOrders(mono, ids);
  state.mono = mono;
}
