/**
 * The links of the drawn picture: the real ones between two visible nodes, and derived ones between
 * two visible nodes joined through hidden nodes (a building makes the plank another building costs).
 * Display only: a derived link holds no field, it is never edited nor saved. Pure, no DOM.
 */
import type { Graph } from "./graph.ts";

export interface DrawLink {
  from: string;
  to: string;
  /** Joined through hidden nodes. */
  derived: boolean;
  /** Edge kinds (real link), or the names of the items it goes through (derived). */
  via: string[];
  /** Only goes through something nearly everything uses (wood, stone): drawn on hover only. */
  common: boolean;
}

/** What may be walked through: making, using, paying, unlocking. Not goals, ages, orders, "near". */
export const FLOW_KINDS = new Set(["input", "output", "made at", "cost", "fuel", "gives", "requires", "unlocks"]);
/** An item used by more than this many entries is a common material. */
export const COMMON_USES = 12;
/** Up to this many links, common materials are drawn too. */
export const SHOW_ALL = 90;
/** The most hidden nodes a derived link goes through (building -> recipe -> item -> building: 2). */
export const MAX_HIDDEN = 3;

export function drawLinks(g: Graph, visible: ReadonlySet<string>): DrawLink[] {
  const out = new Map<string, DrawLink>();
  const next = new Map<string, string[]>();
  const uses = new Map<string, number>();
  for (const e of g.edges) {
    if (e.kind === "age" || e.from === e.to) continue;
    if (visible.has(e.from) && visible.has(e.to)) {
      const k = `${e.from}>${e.to}`;
      const l = out.get(k) ?? { from: e.from, to: e.to, derived: false, via: [], common: false };
      if (!l.via.includes(e.kind)) l.via.push(e.kind);
      out.set(k, l);
    }
    if (!FLOW_KINDS.has(e.kind)) continue;
    (next.get(e.from) ?? next.set(e.from, []).get(e.from)!).push(e.to);
    if (e.from.startsWith("item:")) uses.set(e.from, (uses.get(e.from) ?? 0) + 1);
  }
  const age = (id: string) => g.byId.get(id)!.age;
  for (const start of visible) {
    // breadth first through hidden nodes only; the first visible node ends the path
    const seen = new Set<string>([start]);
    let front = [{ id: start, via: [] as string[], common: false, newest: 0 }];
    for (let hop = 0; hop <= MAX_HIDDEN && front.length; hop++) {
      const then: typeof front = [];
      // paths through rare things first, so a pair is "common" only when every short path is
      front.sort((a, b) => Number(a.common) - Number(b.common));
      for (const p of front) {
        for (const id of next.get(p.id) ?? []) {
          if (visible.has(id)) {
            // never through something of a later age than both ends
            if (hop === 0 || id === start || p.newest > Math.max(age(start), age(id))) continue;
            const k = `${start}>${id}`, old = out.get(k);
            if (!old) out.set(k, { from: start, to: id, derived: true, via: [...p.via], common: p.common });
            else if (old.derived) {
              if (old.common && !p.common) (old.common = false, old.via = [...p.via]);
              else if (old.common === p.common) for (const v of p.via) if (!old.via.includes(v)) old.via.push(v);
            }
          } else if (!seen.has(id)) {
            seen.add(id);
            const n = g.byId.get(id)!;
            then.push({
              id,
              via: n.type === "item" ? [...p.via, n.label] : p.via,
              common: p.common || (uses.get(id) ?? 0) > COMMON_USES,
              newest: Math.max(p.newest, n.age),
            });
          }
        }
      }
      front = then;
    }
  }
  const links = [...out.values()];
  // a small picture can show them all: they are only put aside when they would cover it
  if (links.length <= SHOW_ALL) for (const l of links) l.common = false;
  return links;
}
