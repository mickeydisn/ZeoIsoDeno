/**
 * The growing buildings (rules: `build.grows`): a category of their own, and on their card the list of their kits,
 * one row per layer of the building config (iso-config/building-config). Pure, no DOM.
 */
import { kit2dName, OWN_COLORS } from "../../../../libs/engine/generator/voxelBuilding/relations.ts";
import type { GraphNode } from "./graph.ts";
import type { NodeType } from "./links.ts";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? v as Obj : {});
const list = (v: unknown): Obj[] => (Array.isArray(v) ? v as Obj[] : []);

export const GROWING = "growing";
/** What the filters tick: a node type, or the growing buildings, which leave "Building" for their own box. */
export type Category = NodeType | typeof GROWING;
export const isGrowing = (n: GraphNode): boolean => n.type === "build" && !!n.entry.grows;
export const categoryOf = (n: GraphNode): Category => isGrowing(n) ? GROWING : n.type;
export const growingNodes = (nodes: readonly GraphNode[]): GraphNode[] => nodes.filter(isGrowing).sort((a, b) => a.age - b.age || a.label.localeCompare(b.label));

/** The building configs by name, as /building-config/api/state sends them. */
export type Recipes = Record<string, unknown>;

export interface KitRow {
  layer: string;
  /** The kind of the rules that grows this layer (absent: a layer nothing orders). */
  name?: string;
  /** The 3D kit, its colours, and the sheet of its 2D pictures. */
  kit?: string;
  colors?: string;
  sheet?: string;
  gives: string[];
  cost: { id: string; n: number }[];
  /** "1 to 3 units: 1", one per tier. */
  limits: { upTo: number; most: number | null }[];
  unlock?: string;
  /** How much dearer each further unit is (0.1: 10 %). */
  dearer?: number;
  /** What is not there. */
  missing?: string;
}

export interface GrowBlock {
  config: string;
  graph?: string;
  missing?: string;
  max: number;
  reach: number;
  rows: KitRow[];
  /** Layers no kind orders: the start, fences, paths. */
  others: KitRow[];
  /** Tiers with a limit on all the working parts together. */
  working: { upTo: number; most: number }[];
}

const LAYER_NAMES: Record<string, string> = { H: "Start and walls", F: "Fence", "0": "Ground and paths" };

/** What one unit of a kind gives; `buildName` names the building it works as. */
function givesOf(kind: Obj, buildName: (id: string) => string): string[] {
  const g = obj(kind.gives), w = obj(g.work), out: string[] = [];
  if (g.beds) out.push(`+${g.beds} beds`);
  if (g.capacity) out.push(`+${g.capacity} stored`);
  if (g.workers) out.push(`+${g.workers} worker`);
  if (w.build) out.push(`works as ${buildName(String(w.build))}`);
  if (w.radius) out.push(`range +${w.radius} per further unit`);
  if (w.speed) out.push(`+${Math.round(Number(w.speed) * 100)} % speed per further unit`);
  return out;
}

/** `sheets`: does a sheet of pictures exist (null: the sheet configs were not read). */
export function growBlock(n: GraphNode, recipes: Recipes | null, sheets: (name: string) => boolean, buildName: (id: string) => string): GrowBlock | undefined {
  if (!isGrowing(n)) return undefined;
  const grows = obj(n.entry.grows), config = String(grows.config), recipe = recipes?.[config] ? obj(recipes[config]) : undefined;
  const layers = obj(recipe?.layers), tiers = list(grows.tiers), kinds = list(grows.kinds);
  const kitOf = (layer: string): Pick<KitRow, "kit" | "colors" | "sheet" | "missing"> => {
    if (!recipe) return {};
    if (!(layer in layers)) return { missing: "layer not in the config" };
    const l = obj(layers[layer]), k3 = obj(l.kit3d);
    const kit = k3.kit ? String(k3.kit) : undefined, colors = String(k3.colors ?? OWN_COLORS);
    const sheet = kit ? kit2dName(kit, colors) : typeof l.kit === "string" ? l.kit : undefined;
    if (!sheet) return { missing: "no kit on this layer" };
    return { ...(kit ? { kit, colors } : {}), ...(sheets(sheet) ? { sheet } : { missing: `no pictures (${sheet})` }) };
  };
  const rows = kinds.map((k): KitRow => ({
    layer: String(k.target),
    name: String(k.name ?? k.id),
    ...kitOf(String(k.target)),
    gives: givesOf(k, buildName),
    cost: list(k.cost).map((s) => ({ id: String(s.id), n: Number(s.n) })),
    limits: tiers.map((t) => ({ upTo: Number(t.upTo), most: typeof obj(t.most)[String(k.id)] === "number" ? Number(obj(t.most)[String(k.id)]) : null })),
    ...(k.unlock ? { unlock: String(k.unlock) } : {}),
    ...(Number(k.dearer) > 0 ? { dearer: Number(k.dearer) } : {}),
  }));
  const ordered = new Set(rows.map((r) => r.layer));
  return {
    config,
    ...(typeof recipe?.graph === "string" ? { graph: recipe.graph } : {}),
    ...(recipe ? {} : { missing: recipes ? `no building config "${config}"` : "building configs not read" }),
    max: Number(grows.max),
    reach: Number(grows.reach),
    rows,
    others: Object.keys(layers).filter((l) => !ordered.has(l)).map((layer) => ({ layer, name: LAYER_NAMES[layer] ?? layer, ...kitOf(layer), gives: [], cost: [], limits: [] })),
    working: tiers.filter((t) => typeof t.working === "number").map((t) => ({ upTo: Number(t.upTo), most: Number(t.working) })),
  };
}
