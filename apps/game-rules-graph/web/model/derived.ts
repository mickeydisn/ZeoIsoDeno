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
  /**
   * Not drawn at rest and pulls on nothing: shown on hover. A node hanging on many materials keeps at
   * rest only the link through its most particular one (the fewest users); wood and stone give way.
   */
  common: boolean;
}

/** What may be walked through: making, using, paying, unlocking. Not goals, ages, orders, "near". */
export const FLOW_KINDS = new Set(["input", "output", "made at", "cost", "fuel", "gives", "requires", "unlocks"]);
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
  /** Per derived link: how widely used the material it ends on is, and how long the way is. */
  const score = new Map<DrawLink, number>();
  const age = (id: string) => g.byId.get(id)!.age;
  for (const start of visible) {
    // breadth first through hidden nodes only; the first visible node ends the path
    const seen = new Set<string>([start]);
    let front = [{ id: start, via: [] as string[], users: Infinity, newest: 0 }];
    for (let hop = 0; hop <= MAX_HIDDEN && front.length; hop++) {
      const then: typeof front = [];
      for (const p of front) {
        for (const id of next.get(p.id) ?? []) {
          if (visible.has(id)) {
            // never through something of a later age than both ends
            if (hop === 0 || id === start || p.newest > Math.max(age(start), age(id))) continue;
            const k = `${start}>${id}`, old = out.get(k);
            const rank = (p.users === Infinity ? 0 : p.users) * 10 + hop;
            if (!old) {
              const l: DrawLink = { from: start, to: id, derived: true, via: [...p.via], common: false };
              out.set(k, l);
              score.set(l, rank);
            } else if (old.derived) {
              for (const v of p.via) if (!old.via.includes(v)) old.via.push(v);
              score.set(old, Math.min(score.get(old)!, rank));
            }
          } else if (!seen.has(id)) {
            seen.add(id);
            const n = g.byId.get(id)!;
            const item = n.type === "item";
            then.push({
              id,
              via: item ? [...p.via, n.label] : p.via,
              users: item ? uses.get(id) ?? 0 : p.users,
              newest: Math.max(p.newest, n.age),
            });
          }
        }
      }
      front = then;
    }
  }
  const links = [...out.values()];
  const fed = new Set(links.filter((l) => !l.derived).map((l) => l.to));
  const best = new Map<string, DrawLink>();
  for (const l of links) {
    if (!l.derived) continue;
    const b = best.get(l.to);
    if (!b || score.get(l)! < score.get(b)! || (score.get(l) === score.get(b) && l.from < b.from)) best.set(l.to, l);
  }
  for (const l of links) l.common = l.derived && (fed.has(l.to) || best.get(l.to) !== l);
  return links;
}
