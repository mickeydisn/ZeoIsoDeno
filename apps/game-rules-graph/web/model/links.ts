/**
 * Which fields of a rules entry point at another entry: one table, read to build the graph
 * (graph.ts) and name its relations (card.ts). Pure, no DOM.
 *
 * `path`: dotted field path in the entry ("workshop.in"); a `*` walks every element of a list
 * ("stages.*.cost"). `shape`:
 *   stacks: [{ id, n }]   stack: { id, n }   ids: ["a", "b"]   id: "a"
 * `dir`: "in" means the other node points at the owner (item -> recipe), "out" the reverse.
 */
export const NODE_TYPES = [
  "age", "item", "recipe", "build", "unlock", "objective", "harvest",
  "neighbour", "relic", "part", "biome", "order", "planet", "link",
] as const;
export type NodeType = typeof NODE_TYPES[number];

/** The list of a rules file each node type comes from. */
export const LIST_OF: Record<NodeType, string> = {
  age: "ages", item: "items", recipe: "recipes", build: "builds", unlock: "unlocks", objective: "objectives",
  harvest: "harvest", neighbour: "neighbours", relic: "relics", part: "parts", biome: "biomes", order: "orders",
  planet: "planets", link: "links",
};

/** UI names (English). The data inside stays as written. */
export const TYPE_LABEL: Record<NodeType, string> = {
  age: "Age", item: "Item", recipe: "Recipe", build: "Building", unlock: "Technology", objective: "Objective",
  harvest: "Harvest source", neighbour: "Neighbour", relic: "Relic", part: "Capsule part", biome: "Biome",
  order: "Order", planet: "Planet", link: "Transport link",
};

export type Shape = "stacks" | "stack" | "ids" | "id";

export interface LinkField {
  owner: NodeType;
  path: string;
  shape: Shape;
  other: NodeType;
  dir: "in" | "out";
  /** Edge kind, shown in the UI. */
  kind: string;
  /** Only for entries where this holds. */
  only?: (entry: Record<string, unknown>) => boolean;
  /** Values that are not links ("hand" for recipe.at). */
  skip?: string[];
}

const whenType = (t: string) => (e: Record<string, unknown>) => (e.when as { type?: string } | undefined)?.type === t;

export const LINK_FIELDS: LinkField[] = [
  // recipes
  { owner: "recipe", path: "in", shape: "stacks", other: "item", dir: "in", kind: "input" },
  { owner: "recipe", path: "out", shape: "stack", other: "item", dir: "out", kind: "output" },
  { owner: "recipe", path: "at", shape: "id", other: "build", dir: "in", kind: "made at", skip: ["hand"] },
  { owner: "recipe", path: "needs", shape: "id", other: "unlock", dir: "in", kind: "requires" },
  // buildings
  { owner: "build", path: "cost", shape: "stacks", other: "item", dir: "in", kind: "cost" },
  { owner: "build", path: "workshop.in", shape: "stacks", other: "item", dir: "in", kind: "input" },
  { owner: "build", path: "workshop.out", shape: "stacks", other: "item", dir: "out", kind: "output" },
  { owner: "build", path: "extractor.item", shape: "id", other: "item", dir: "out", kind: "output" },
  { owner: "build", path: "power.fuel.item", shape: "id", other: "item", dir: "in", kind: "fuel" },
  { owner: "build", path: "planter.item", shape: "id", other: "item", dir: "in", kind: "input" },
  { owner: "build", path: "herd.buy", shape: "stacks", other: "item", dir: "in", kind: "cost" },
  { owner: "build", path: "salvage", shape: "stacks", other: "item", dir: "out", kind: "gives" },
  { owner: "build", path: "stages.*.cost", shape: "stacks", other: "item", dir: "in", kind: "cost" },
  { owner: "build", path: "grows.kinds.*.cost", shape: "stacks", other: "item", dir: "in", kind: "cost" },
  { owner: "build", path: "grows.kinds.*.gives.work.build", shape: "id", other: "build", dir: "in", kind: "works as" },
  { owner: "build", path: "grows.kinds.*.unlock", shape: "id", other: "unlock", dir: "in", kind: "requires" },
  { owner: "build", path: "near.of", shape: "id", other: "build", dir: "in", kind: "near" },
  { owner: "build", path: "planet", shape: "id", other: "planet", dir: "in", kind: "on" },
  // technologies (research)
  { owner: "unlock", path: "cost", shape: "stacks", other: "item", dir: "in", kind: "cost" },
  { owner: "unlock", path: "needs", shape: "ids", other: "unlock", dir: "in", kind: "requires" },
  { owner: "unlock", path: "group", shape: "ids", other: "unlock", dir: "in", kind: "optional" },
  { owner: "unlock", path: "needsBuilds", shape: "ids", other: "build", dir: "in", kind: "requires" },
  { owner: "unlock", path: "effects.builds", shape: "ids", other: "build", dir: "out", kind: "unlocks" },
  { owner: "unlock", path: "effects.ores", shape: "ids", other: "item", dir: "out", kind: "unlocks" },
  { owner: "unlock", path: "auto.item", shape: "id", other: "item", dir: "in", kind: "auto" },
  // objectives
  { owner: "objective", path: "next", shape: "id", other: "objective", dir: "out", kind: "next" },
  { owner: "objective", path: "when.build", shape: "id", other: "build", dir: "in", kind: "goal" },
  { owner: "objective", path: "when.item", shape: "id", other: "item", dir: "in", kind: "goal" },
  { owner: "objective", path: "when.items", shape: "ids", other: "item", dir: "in", kind: "goal" },
  { owner: "objective", path: "when.recipe", shape: "id", other: "recipe", dir: "in", kind: "goal" },
  { owner: "objective", path: "when.unlock", shape: "id", other: "unlock", dir: "in", kind: "goal" },
  { owner: "objective", path: "when.n", shape: "id", other: "age", dir: "in", kind: "goal", only: whenType("age") },
  { owner: "objective", path: "planet", shape: "id", other: "planet", dir: "in", kind: "on" },
  // harvest sources
  { owner: "harvest", path: "gives", shape: "stack", other: "item", dir: "out", kind: "gives" },
  { owner: "harvest", path: "bonus.id", shape: "id", other: "item", dir: "out", kind: "gives" },
  { owner: "harvest", path: "find.id", shape: "id", other: "item", dir: "out", kind: "gives" },
  { owner: "harvest", path: "also.id", shape: "id", other: "item", dir: "out", kind: "gives" },
  { owner: "harvest", path: "tool.item", shape: "id", other: "item", dir: "in", kind: "tool" },
  // the world
  { owner: "neighbour", path: "wants", shape: "stacks", other: "item", dir: "in", kind: "wants" },
  { owner: "neighbour", path: "gives", shape: "stacks", other: "item", dir: "out", kind: "gives" },
  { owner: "neighbour", path: "biome", shape: "id", other: "biome", dir: "in", kind: "lives in" },
  { owner: "relic", path: "gives", shape: "stacks", other: "item", dir: "out", kind: "gives" },
  { owner: "part", path: "item", shape: "id", other: "item", dir: "out", kind: "found" },
  { owner: "part", path: "fixed", shape: "id", other: "item", dir: "out", kind: "fixed" },
  { owner: "biome", path: "gives", shape: "stacks", other: "item", dir: "out", kind: "gives" },
  { owner: "order", path: "item", shape: "id", other: "item", dir: "in", kind: "wants" },
  { owner: "order", path: "plans", shape: "ids", other: "unlock", dir: "out", kind: "suggests" },
  { owner: "planet", path: "harvest.*.gives", shape: "stack", other: "item", dir: "out", kind: "gives" },
  { owner: "link", path: "cost", shape: "stacks", other: "item", dir: "in", kind: "cost" },
  { owner: "link", path: "needs", shape: "id", other: "unlock", dir: "in", kind: "requires" },
];

/** The ids a field holds in an entry, with their amount for stacks. `*` walks lists. */
export function readLinkField(entry: unknown, f: LinkField): { id: string; n?: number }[] {
  if (f.only && !f.only(entry as Record<string, unknown>)) return [];
  let values: unknown[] = [entry];
  for (const seg of f.path.split(".")) {
    const next: unknown[] = [];
    for (const v of values) {
      if (seg === "*") {
        if (Array.isArray(v)) next.push(...v);
      } else if (v && typeof v === "object" && !Array.isArray(v) && seg in v) {
        next.push((v as Record<string, unknown>)[seg]);
      }
    }
    values = next;
  }
  const out: { id: string; n?: number }[] = [];
  const stack = (s: unknown) => {
    if (s && typeof s === "object" && "id" in s && (s as { id: unknown }).id != null) {
      const { id, n } = s as { id: unknown; n?: unknown };
      out.push({ id: String(id), n: typeof n === "number" ? n : undefined });
    }
  };
  for (const v of values) {
    if (f.shape === "stacks" && Array.isArray(v)) v.forEach(stack);
    else if (f.shape === "stack") stack(v);
    else if (f.shape === "ids" && Array.isArray(v)) v.forEach((x) => x != null && out.push({ id: String(x) }));
    else if (f.shape === "id" && v != null && typeof v !== "object") out.push({ id: String(v) });
  }
  return out.filter((v) => !f.skip?.includes(v.id));
}
