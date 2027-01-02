/**
 * The World fields of a save, repaired like the others (see save.ts), and several worlds in one
 * text (`{ worlds: { earth: state, ... } }`), for planets later.
 */
import { isObject, isNum } from "../../core/json.ts";
import type { Stack } from "../types.ts";
import type { TradeRoute } from "../trade/types.ts";
import type { DealSet } from "../trade/types.ts";
import type { Link, Town, WorldState } from "../types/world.ts";

type Obj = Record<string, unknown>;


function stacks(v: unknown): Stack[] {
  return (Array.isArray(v) ? v : []).filter((e): e is Stack => isObject(e) && typeof e.id === "string" && isNum(e.n) && e.n > 0).map((e) => ({ id: e.id, n: Math.floor(e.n) }));
}

/** How the exchanges of a village are set. */
function savedDeals(v: Obj): Record<string, DealSet> {
  return Object.fromEntries(Object.entries(v).flatMap(([key, d]): [string, DealSet][] =>
    isObject(d)
      ? [[key, {
        ...(typeof d.on === "boolean" ? { on: d.on } : {}),
        ...(isNum(d.keep) && d.keep >= 0 ? { keep: Math.floor(d.keep) } : {}),
        ...(isNum(d.limit) && d.limit >= 0 ? { limit: Math.floor(d.limit) } : {}),
        ...(d.hand === true ? { hand: true as const } : {}),
      }]]
      : []
  ));
}

/** The routes of a trading post. */
export function savedTrade(v: unknown): { trade?: TradeRoute[] } {
  if (!Array.isArray(v)) return {};
  const trade = v.flatMap((r): TradeRoute[] => {
    if (!isObject(r) || typeof r.village !== "string" || !isNum(r.workers)) return [];
    const trips = (Array.isArray(r.trips) ? r.trips : []).flatMap((t) =>
      isObject(t) && isNum(t.out) && isNum(t.back) && t.back > t.out ? [{ out: t.out, back: t.back, load: stacks(t.load), ...(isNum(t.who) ? { who: t.who } : {}), ...(typeof t.deal === "string" ? { deal: t.deal } : {}) }] : []
    );
    return [{
      village: r.village,
      workers: Math.max(0, Math.floor(r.workers)),
      ...(typeof r.last === "string" ? { last: r.last } : {}),
      ...(r.rail === true ? { rail: true as const } : {}),
      ...(r.hand === true ? { hand: true as const } : {}),
      ...(trips.length ? { trips } : {}),
    }];
  });
  return trade.length ? { trade } : {};
}

export function cleanWorld(r: Obj, bad: (why: string) => void): WorldState {
  const out: WorldState = {};
  const keep = <T>(name: string, v: unknown, ok: (e: unknown, k: string) => T | null): Record<string, T> => {
    const rec: Record<string, T> = {};
    if (v !== undefined && !isObject(v)) bad(`${name}: lost`);
    for (const [k, e] of Object.entries(isObject(v) ? v : {})) {
      const good = ok(e, k);
      if (good === null) bad(`${name}: an entry was dropped`);
      else rec[k] = good;
    }
    return rec;
  };
  const list = <T>(name: string, v: unknown, ok: (e: Obj) => T | null): T[] => {
    if (v !== undefined && !Array.isArray(v)) bad(`${name}: lost`);
    return (Array.isArray(v) ? v : []).flatMap((e) => {
      const good = isObject(e) ? ok(e) : null;
      if (good === null) bad(`${name}: an entry was dropped`);
      return good === null ? [] : [good];
    });
  };

  if (isObject(r.home) && isNum(r.home.x) && isNum(r.home.y)) out.home = { x: r.home.x, y: r.home.y };
  if (r.seen_areas !== undefined) out.seen_areas = keep("seen_areas", r.seen_areas, (e, k) => e === true && /^-?\d+,-?\d+$/.test(k) ? true as const : null);
  if (r.found !== undefined) out.found = keep("found", r.found, (e) => isNum(e) ? e : null);
  if (r.ageAt !== undefined) out.ageAt = keep("ageAt", r.ageAt, (e) => isNum(e) ? e : null);
  if (r.neighbours !== undefined) {
    out.neighbours = keep("neighbours", r.neighbours, (e) =>
      isObject(e) && isNum(e.trust) && isNum(e.trades) && isNum(e.nextAt)
        ? {
          trust: e.trust,
          trades: e.trades,
          nextAt: e.nextAt,
          ...(isNum(e.people) ? { people: e.people } : {}),
          ...(isNum(e.sentAt) ? { sentAt: e.sentAt } : {}),
          ...(isNum(e.gift) ? { gift: e.gift } : {}),
          ...(e.choice === "trade" || e.choice === "craft" ? { choice: e.choice } : {}),
          ...(e.size === 2 || e.size === 3 ? { size: e.size } : {}),
          ...(isObject(e.deals) ? { deals: savedDeals(e.deals) } : {}),
          ...(e.dock !== undefined ? { dock: stacks(e.dock) } : {}),
          ...(isNum(e.rail) ? { rail: e.rail } : {}),
        }
        : null);
  }
  if (r.tradeRoads !== undefined) {
    out.tradeRoads = keep("tradeRoads", r.tradeRoads, (e) =>
      isObject(e) && isNum(e.work) && Array.isArray(e.nodes)
        ? {
          work: e.work,
          nodes: e.nodes.flatMap((p) => isObject(p) && isNum(p.x) && isNum(p.y) ? [{ x: p.x, y: p.y }] : []),
          ...(isObject(e.at) && isNum(e.at.x) && isNum(e.at.y) ? { at: { x: e.at.x, y: e.at.y } } : {}),
        }
        : null);
  }
  if (r.towns !== undefined) {
    out.towns = list("towns", r.towns, (e): Town | null =>
      isNum(e.id) && e.id > 0 && typeof e.biome === "string" && isNum(e.x) && isNum(e.y)
        ? {
          id: e.id,
          name: typeof e.name === "string" ? e.name : "",
          biome: e.biome,
          x: e.x,
          y: e.y,
          level: isNum(e.level) ? Math.max(1, Math.floor(e.level)) : 1,
          stock: stacks(e.stock),
          grows: stacks(e.grows),
          acc: isNum(e.acc) ? e.acc : 0,
          ...(isNum(e.people) ? { people: e.people } : {}),
          ...(isNum(e.homes) ? { homes: e.homes } : {}),
          ...(e.larder !== undefined ? { larder: stacks(e.larder) } : {}),
          ...(isNum(e.next) ? { next: e.next } : {}),
          ...(isNum(e.made) ? { made: e.made } : {}),
          ...(isNum(e.sentAt) ? { sentAt: e.sentAt } : {}),
          ...(e.choice === "trade" || e.choice === "craft" ? { choice: e.choice } : {}),
        }
        : null);
  }
  if (r.links !== undefined) {
    const ids = new Set([0, ...(out.towns ?? []).map((t) => t.id)]);
    out.links = list("links", r.links, (e): Link | null =>
      isNum(e.id) && isNum(e.a) && isNum(e.b) && ids.has(e.a) && ids.has(e.b) && typeof e.kind === "string" && typeof e.item === "string"
        ? { id: e.id, a: e.a, b: e.b, kind: e.kind, item: e.item, ...(typeof e.back === "string" ? { back: e.back } : {}), ...(e.fed === true ? { fed: true as const } : {}), acc: isNum(e.acc) ? e.acc : 0 }
        : null);
  }
  if (isObject(r.launch) && isNum(r.launch.t)) out.launch = { t: r.launch.t };
  if (isObject(r.ended) && isNum(r.ended.time) && isObject(r.ended.figures)) out.ended = structuredClone(r.ended) as WorldState["ended"];
  if (isNum(r.bestPerMin)) out.bestPerMin = r.bestPerMin;
  if (r.film !== undefined) {
    out.film = list("film", r.film, (e) =>
      isNum(e.t) && isNum(e.age) && Array.isArray(e.builds)
        ? { t: e.t, age: e.age, builds: e.builds.filter((b): b is [string, number, number] => Array.isArray(b) && typeof b[0] === "string" && isNum(b[1]) && isNum(b[2])) }
        : null);
  }
  return out;
}
