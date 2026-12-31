/** The monorail of a save: what does not hold together is forgotten. */
import type { Mono, MonoLine, MonoOrder, MonoSignal, MonoStation, MonoTile, MonoTrain } from "./types.ts";

const num = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const side = (n: unknown) => n === 0 || n === 1 || n === 2 || n === 3;
const obj = <T>(v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, T>;
const list = <T>(v: unknown) => (Array.isArray(v) ? v : []) as T[];

export const isOrder = (o: MonoOrder): boolean =>
  num(o?.station) && (o.take === "all" || o.take === "none" || (Array.isArray(o.take) && o.take.every((x) => typeof x === "string"))) &&
  typeof o.drop === "boolean" && ["done", "full", "time"].includes(o.until) && (o.seconds === undefined || (num(o.seconds) && o.seconds >= 0 && o.seconds <= 3600));

export function cleanMono(raw: unknown): Mono | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Partial<Mono>;
  const track = Object.fromEntries(Object.entries(obj<MonoTile>(r.track)).filter(([k, t]) => /^-?\d+,-?\d+$/.test(k) && num(t?.h) && num(t.links) && (t.up === undefined || side(t.up))));
  const signals = Object.fromEntries(Object.entries(obj<MonoSignal>(r.signals)).filter(([k, s]) => track[k] && side(s?.side) && (s.kind === "block" || s.kind === "path")));
  const stations = list<MonoStation>(r.stations).filter((s) =>
    num(s?.id) && (s.kind === "station" || s.kind === "stop" || s.kind === "depot") && typeof s.name === "string" && num(s.of) && num(s.x) && num(s.y) && side(s.turn) && num(s.level) && (s.with === undefined || num(s.with)) && (s.village === undefined || typeof s.village === "string")
  );
  const trains = list<MonoTrain>(r.trains).filter((t) =>
    num(t?.id) && typeof t.name === "string" && num(t.wagons) && num(t.at) && num(t.clear) && num(t.speed) && num(t.order) && num(t.waited) && num(t.acc) &&
    Array.isArray(t.tiles) && (t.tiles.length > 0 || stations.some((s) => s.kind === "depot" && s.id === t.depot)) && t.tiles.every((k) => track[k]) && Array.isArray(t.cargo) && t.cargo.every((x) => typeof x?.id === "string" && num(x.n)) &&
    (t.line === undefined || num(t.line))
  );
  const lines = list<MonoLine>(r.lines).filter((l) => num(l?.id) && typeof l.name === "string" && num(l.colour) && Array.isArray(l.orders) && l.orders.every(isOrder) && (l.trade === undefined || typeof l.trade === "string"));
  return { track, signals, stations, trains, lines };
}
