/** Which nodes show. Pure, no DOM. */
import type { Graph } from "./graph.ts";
import { type Category, categoryOf, GROWING } from "./growing.ts";
import { NODE_TYPES } from "./links.ts";

export interface Filters {
  ages: Set<number>;
  types: Set<Category>;
}

/** On load: the buildings of the first age, nothing else. */
export const defaultFilters = (): Filters => ({ ages: new Set([1]), types: new Set<Category>(["build", GROWING]) });

export const allAges = (g: Graph): number[] => [...new Set(g.nodes.map((n) => n.age))].sort((a, b) => a - b);
export const allTypes = (g: Graph): Category[] => {
  const present = new Set(g.nodes.map(categoryOf));
  return NODE_TYPES.flatMap((t): Category[] => t === "build" ? [t, GROWING] : [t]).filter((t) => present.has(t));
};

export const visibleIds = (g: Graph, f: Filters): Set<string> =>
  new Set(g.nodes.filter((n) => f.ages.has(n.age) && f.types.has(categoryOf(n))).map((n) => n.id));

/** These nodes and their direct neighbours, whatever the filters say. */
export function withNeighbours(g: Graph, ids: ReadonlySet<string>): Set<string> {
  const out = new Set(ids);
  for (const e of g.edges) {
    if (e.kind === "age" || e.kind === "next age") continue;
    if (ids.has(e.from)) out.add(e.to);
    if (ids.has(e.to)) out.add(e.from);
  }
  return out;
}

/** The local graph: what is at most `depth` links away from a node, either way. */
export function neighbourhood(g: Graph, id: string, depth: number): Set<string> {
  let out = new Set(g.byId.has(id) ? [id] : []);
  for (let d = 0; d < depth; d++) out = withNeighbours(g, out);
  return out;
}
