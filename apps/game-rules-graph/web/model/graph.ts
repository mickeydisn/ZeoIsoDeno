/**
 * The game's tech tree as a graph, built from the rules files (iso-config/game-rules/*.json,
 * format: @iso-engine/game/phases.ts). Pure: the page and the tests share it.
 *
 *   buildGraph(files) -> { nodes, edges, order, dangling }
 *
 * A node is one entry of a list (item, recipe, building, technology, ...), merged over the
 * files that define or complete it (`files`: those files, in the order of `needs`).
 * An edge comes from a field of LINK_FIELDS (links.ts), plus the derived ones: age -> next age,
 * and age -> every node of that age ("age" kind, membership).
 */
import { entryKey, grownMore, needsOf, phaseOrder, type PhaseFiles } from "@iso-engine/game/phases.ts";
import { isObject } from "@iso-engine/core/json.ts";
import { kindOf } from "../../../../libs/web/gameUi/names.ts";
import { LINK_FIELDS, LIST_OF, NODE_TYPES, type NodeType, readLinkField } from "./links.ts";

type Obj = Record<string, unknown>;

export interface GraphNode {
  /** `${type}:${key}` */
  id: string;
  type: NodeType;
  /** The entry's id (or `sheet/label` for a harvest rule; the age number for an age). */
  key: string;
  label: string;
  /** The age the node belongs to (its `age` field, else the age of the file that adds it). */
  age: number;
  /** The files that have an entry with this key, in phase order. The first one adds it. */
  files: string[];
  /** The entry with every file's fields merged (what the game reads). */
  entry: Obj;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  kind: string;
  n?: number;
  /** Index in LINK_FIELDS of the field that holds the link; -1 for derived edges. */
  field: number;
  /** The node whose entry holds the link. */
  owner: string;
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  byId: Map<string, GraphNode>;
  /** Phase files, in the order of `needs`. */
  order: string[];
  /** The age of each file. */
  fileAge: Record<string, number>;
  /** Links to an entry that does not exist: `owner path -> id`. */
  dangling: { owner: string; path: string; id: string }[];
}

export const nodeId = (type: NodeType, key: string): string => `${type}:${key}`;

/** The age of each file: its own `ages` entry, else the number of its name (age7_...), else after the files it needs. */
export function fileAges(files: PhaseFiles, order: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [i, name] of order.entries()) {
    const f = files[name] as Obj;
    const ages = Array.isArray(f?.ages) ? f.ages as Obj[] : [];
    const own = ages.map((a) => a.id).find((id) => typeof id === "number") as number | undefined;
    const fromName = /^age(\d+)/.exec(name)?.[1];
    const fromNeeds = Math.max(0, ...needsOf(f).map((n) => out[n] ?? 0)) + 1;
    out[name] = own ?? (fromName ? Number(fromName) : (i === 0 ? 1 : fromNeeds));
  }
  return out;
}

function labelOf(type: NodeType, key: string, e: Obj): string {
  if (typeof e.name === "string" && e.name) return e.name;
  if (type === "harvest") return String(e.label ?? e.sheet ?? key);
  if (type === "objective" && typeof e.text === "string") return e.text.length > 48 ? e.text.slice(0, 47) + "…" : e.text;
  if (type === "order" && typeof e.text === "string") return e.text.length > 48 ? e.text.slice(0, 47) + "…" : e.text;
  if (type === "age") return `Age ${key}`;
  return key;
}

export function buildGraph(files: PhaseFiles): Graph {
  const { order } = phaseOrder(files);
  const fileAge = fileAges(files, order);
  const nodes: GraphNode[] = [];
  const byId = new Map<string, GraphNode>();

  for (const type of NODE_TYPES) {
    const list = LIST_OF[type];
    for (const name of order) {
      const file = files[name] as Obj;
      if (!Array.isArray(file?.[list])) continue;
      for (const e of file[list] as Obj[]) {
        const key = entryKey(list, e);
        const id = nodeId(type, key);
        const old = byId.get(id);
        if (old) {
          old.files.push(name);
          Object.assign(old.entry, structuredClone(e), isObject(old.entry.grows) && isObject(e.grows) ? { grows: grownMore(old.entry.grows, structuredClone(e.grows)) } : {});
        } else {
          const n: GraphNode = { id, type, key, label: "", age: fileAge[name], files: [name], entry: structuredClone(e) };
          byId.set(id, n);
          nodes.push(n);
        }
      }
    }
  }
  // a harvest rule has no name: what its plants are called in the game (the texts `plant_<kind>`)
  const texts: Record<string, string> = Object.assign({}, ...order.map((name) => (files[name] as Obj).texts ?? {}));
  for (const n of nodes) {
    n.label = labelOf(n.type, n.key, n.entry);
    if (n.type === "harvest") n.label = texts[`plant_${kindOf(String(n.entry.sheet), String(n.entry.label ?? ""))}`] ?? n.label;
    if (n.type === "age") n.age = Number(n.key);
    else if (typeof n.entry.age === "number") n.age = n.entry.age;
  }

  const edges: GraphEdge[] = [];
  const dangling: Graph["dangling"] = [];
  const seen = new Set<string>();
  const add = (e: Omit<GraphEdge, "id">) => {
    let id = `${e.from}>${e.to}>${e.kind}`;
    for (let i = 2; seen.has(id); i++) id = `${e.from}>${e.to}>${e.kind}#${i}`;
    seen.add(id);
    edges.push({ id, ...e });
  };
  for (const [fi, f] of LINK_FIELDS.entries()) {
    for (const n of nodes) {
      if (n.type !== f.owner) continue;
      for (const v of readLinkField(n.entry, f)) {
        const other = nodeId(f.other, v.id);
        if (!byId.has(other)) {
          dangling.push({ owner: n.id, path: f.path, id: v.id });
          continue;
        }
        add({ from: f.dir === "in" ? other : n.id, to: f.dir === "in" ? n.id : other, kind: f.kind, n: v.n, field: fi, owner: n.id });
      }
    }
  }
  // derived: the ages one after the other, and what each age holds
  const ages = nodes.filter((n) => n.type === "age").sort((a, b) => a.age - b.age);
  for (let i = 1; i < ages.length; i++) add({ from: ages[i - 1].id, to: ages[i].id, kind: "next age", field: -1, owner: ages[i].id });
  const ageNode = new Map(ages.map((a) => [a.age, a.id]));
  for (const n of nodes) {
    const a = ageNode.get(n.age);
    if (n.type !== "age" && a) add({ from: a, to: n.id, kind: "age", field: -1, owner: n.id });
  }
  return { nodes, edges, byId, order, fileAge, dangling };
}

/** Every node reached from `start` following edges forward (`down`) or backward (`up`), `start` excluded. */
export function reach(g: Graph, start: string, dir: "up" | "down", kinds?: (kind: string) => boolean, depth = Infinity): Set<string> {
  const adj = new Map<string, string[]>();
  for (const e of g.edges) {
    if (kinds && !kinds(e.kind)) continue;
    const [a, b] = dir === "down" ? [e.from, e.to] : [e.to, e.from];
    (adj.get(a) ?? adj.set(a, []).get(a)!).push(b);
  }
  const out = new Set<string>();
  let front = [start];
  for (let d = 0; d < depth && front.length; d++) {
    const next: string[] = [];
    for (const id of front) {
      for (const b of adj.get(id) ?? []) if (b !== start && !out.has(b)) (out.add(b), next.push(b));
    }
    front = next;
  }
  return out;
}

/** Counts by node type and by edge kind (for the stats line and the tests). */
export function countBy<T>(list: T[], key: (t: T) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of list) out[key(t)] = (out[key(t)] ?? 0) + 1;
  return out;
}
