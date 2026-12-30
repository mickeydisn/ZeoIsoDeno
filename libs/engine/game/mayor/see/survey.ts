/**
 * The city in distances: how far each quarter is, by the paths, from the nearest reserve, carriers, workshop and
 * home, how near each raw thing is, and how much longer than a straight line the ways are. Read at each review
 * (daily.ts); the mayor's answers and the council's report use the same numbers.
 */
import { newGraphIndex, routeSpan } from "../../roads/graph.ts";
import type { Placed } from "../../types.ts";
import type { Hands } from "../act/hands.ts";

export type Sort = "store" | "relay" | "shop" | "home";
export const SORTS: readonly Sort[] = ["store", "relay", "shop", "home"];

export interface QuarterWays {
  id: number;
  is: Sort[];
  /** Tiles of path to the nearest quarter of each sort, itself left out unless it is one; null: none is joined. */
  to: Record<Sort, number | null>;
}

export interface Survey {
  quarters: QuarterWays[];
  /** The mean over the quarters that ask for it: reserves of the workshops, reserves of the homes, homes of the workshops. */
  town: { shopStore: number | null; homeStore: number | null; shopHome: number | null; shopRelay: number | null };
  /** Tiles from the camp to the nearest place that gives each raw thing. */
  raw: Record<string, number>;
  /** The quarters no path joins to the camp's reserves. */
  alone: number[];
}

/** Tiles of path between two places, asked many times on the same state. */
export function spans(p: Hands): (a: number, b: number) => number | null {
  const index = newGraphIndex(), kept = new Map<string, number | null>(), { s } = p;
  return (a, b) => {
    const k = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (!kept.has(k)) kept.set(k, a === b ? 0 : routeSpan(s, a, b, p.rules, p.world.view, index));
    return kept.get(k)!;
  };
}

const mean = (list: (number | null)[]) => {
  const known = list.filter((n) => n !== null);
  return known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null;
};

export function survey(p: Hands, raws: string[], span = spans(p)): Survey {
  const parts = new Map<number, Placed[]>();
  for (const q of p.s.placed) if (q.part && q.built) (parts.get(q.part.of) ?? parts.set(q.part.of, []).get(q.part.of)!).push(q);
  const lodged = new Set(p.s.citizens.map((z) => z.home));
  const quarters = p.s.placed.filter((q) => !q.part && q.built && !p.land.isOutpost(q)).flatMap((q) => {
    const mine = [q, ...parts.get(q.id) ?? []], defs = mine.map((x) => p.def(x.build));
    const is: Sort[] = [
      ...defs.some((d) => d.role === "depot") ? ["store" as const] : [], ...defs.some((d) => d.role === "relay" && !d.carry) ? ["relay" as const] : [],
      ...defs.some((d) => d.workshop || d.extractor) ? ["shop" as const] : [], ...mine.some((x) => lodged.has(x.id)) ? ["home" as const] : [],
    ];
    return q.grow || is.length ? [{ q, is }] : [];
  });
  const list = quarters.map(({ q, is }): QuarterWays => {
    const to = Object.fromEntries(SORTS.map((sort) => {
      if (is.includes(sort)) return [sort, 0];
      const ways = quarters.filter((x) => x.is.includes(sort)).map((x) => ({ x, d: Math.hypot(x.q.x - q.x, x.q.y - q.y) })).sort((a, b) => a.d - b.d);
      let best: number | null = null;
      // no path is shorter than the straight line
      for (const { x, d } of ways) {
        if (best !== null && d >= best) break;
        const n = span(q.id, x.q.id);
        if (n !== null && (best === null || n < best)) best = Math.round(n);
      }
      return [sort, best];
    })) as QuarterWays["to"];
    return { id: q.id, is, to };
  });
  const of = (sort: Sort, to: Sort) => mean(list.filter((q) => q.is.includes(sort)).map((q) => q.to[to]));
  const raw: Record<string, number> = {};
  for (const item of raws) {
    const at = p.land.source(item);
    if (at) raw[item] = Math.round(Math.hypot(at.x - p.land.camp.x, at.y - p.land.camp.y));
  }
  return {
    quarters: list, raw,
    town: { shopStore: of("shop", "store"), homeStore: of("home", "store"), shopHome: of("shop", "home"), shopRelay: of("shop", "relay") },
    alone: list.filter((q) => q.to.store === null).map((q) => q.id),
  };
}
