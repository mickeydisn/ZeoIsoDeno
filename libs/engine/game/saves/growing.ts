/** The growing buildings and the city of a save, repaired like the others (save.ts). */

import type { GrowCell, GrowState, GrowPart } from "../growing/types.ts";
import type { CityState } from "../types/life.ts";
import { isObject, isNum } from "../../core/json.ts";

/** A part of a growing building (its parent is looked for once every building is read). */
export function savedPart(raw: unknown): { part?: GrowPart } {
  if (!isObject(raw) || !isNum(raw.of) || typeof raw.kind !== "string" || !isNum(raw.n) || raw.n < 1) return {};
  const more = Object.fromEntries((["radius", "hands", "porters"] as const).flatMap((k) => isNum(raw[k]) && (raw[k] as number) > 0 ? [[k, raw[k] as number]] : []));
  return { part: { of: raw.of, kind: raw.kind, n: Math.floor(raw.n), ...more } };
}

/** The levels of the tiles, when there is one for each; else the building stands on one level. */
const savedRelief = (v: unknown, n: number): { relief?: number[] } => Array.isArray(v) && v.length === n && v.every(Number.isInteger) ? { relief: v as number[] } : {};

/** A growing building of a save: odd cells are dropped, an odd whole is forgotten (the building grows its start anew). */
export function savedGrow(v: unknown): { grow?: GrowState } {
  if (!isObject(v) || !Number.isInteger(v.seed) || !Number.isInteger(v.level) || !Array.isArray(v.names) || !v.names.every((n) => typeof n === "string")) return {};
  const names = v.names as string[];
  const cells = (l: unknown): GrowCell[] => (Array.isArray(l) ? l : []).filter((k): k is GrowCell => Array.isArray(k) && k.length === 5 && k.every(Number.isInteger) && k[2] >= 0 && k[2] < names.length);
  const counts = (l: unknown) => (Array.isArray(l) ? l : []).flatMap((u) => isObject(u) && typeof u.kind === "string" && Number.isInteger(u.n) && (u.n as number) > 0 ? [{ kind: u.kind.replace(/^courtyard(?=\d+$)/, "wideway"), n: u.n as number }] : []);
  const o = isObject(v.order) ? v.order : null;
  const stacks = (l: unknown) => (Array.isArray(l) ? l : []).flatMap((s) => isObject(s) && typeof s.id === "string" && isNum(s.n) && s.n > 0 ? [{ id: s.id, n: s.n }] : []);
  const cut = isObject(v.cut) && Array.isArray(v.cut.units) ? v.cut.units.filter((n) => Number.isInteger(n) && n >= 0) as number[] : [];
  return {
    grow: {
      seed: v.seed as number,
      level: v.level as number,
      ...(Number.isInteger(v.base) ? { base: v.base as number } : {}),
      ...(Number.isInteger(v.gate) && (v.gate as number) >= 0 && (v.gate as number) < 4 ? { gate: v.gate as number } : {}),
      names,
      grown: cells(v.grown),
      closed: cells(v.closed),
      ...savedRelief(v.relief, cells(v.grown).length + cells(v.closed).length),
      ...(isObject(v.flag) && Number.isInteger(v.flag.x) && Number.isInteger(v.flag.y) ? { flag: { x: v.flag.x as number, y: v.flag.y as number } } : {}),
      ...(isObject(v.pylon) && Number.isInteger(v.pylon.x) && Number.isInteger(v.pylon.y) && [0, 1, 2, 3].includes(v.pylon.side as number) ? { pylon: v.pylon as GrowState["pylon"] } : {}),
      ...(Array.isArray(v.seats) ? { seats: v.seats.filter((k): k is [string, number, number] => Array.isArray(k) && k.length === 3 && typeof k[0] === "string" && Number.isInteger(k[1]) && Number.isInteger(k[2])) } : {}),
      done: counts(v.done),
      ...(Array.isArray(v.tiles) && v.tiles.every((n) => Number.isInteger(n) && n >= 0) ? { tiles: v.tiles as number[] } : {}),
      ...(Number.isInteger(v.cuts) ? { cuts: v.cuts as number } : {}),
      ...(v.cleared === true ? { cleared: true as const } : {}),
      ...(Array.isArray(v.redo) ? { redo: v.redo.filter((k): k is string => typeof k === "string") } : {}),
      // not `asked`: the page is asked again
      ...(o ? { order: { units: counts(o.units), got: stacks(o.got), ...(Array.isArray(o.paid) ? { paid: o.paid.map(stacks) } : {}), ...(isNum(o.since) ? { since: o.since } : {}) } } : {}),
      ...(cut.length ? { cut: { units: cut, ...((v.cut as { after?: unknown }).after ? { after: true as const } : {}) } } : {}),
    },
  };
}

/** The city of a save: anything odd falls back to nothing won yet. */
export function cleanCity(r: Record<string, unknown>): CityState {
  const n = (v: unknown) => (isNum(v) && v > 0 ? v : 0);
  const content = (["villager", "craftsman", "townsman"] as const).filter((k) => Array.isArray(r.content) && r.content.includes(k));
  return { ...(Array.isArray(r.content) ? { content } : {}), rank: Math.min(5, Math.floor(n(r.rank))), know: n(r.know), done: Math.floor(n(r.done)), next: n(r.next), ...(isNum(r.order) ? { order: Math.floor(r.order) } : {}), ...(isNum(r.show) ? { show: r.show } : {}), ...(isNum(r.fete) ? { fete: r.fete } : {}) };
}
