/**
 * Recipe compiler: modules -> sockets -> which sockets may touch -> the fewest labels and
 * links -> a BuildingConfig (normalized). Pure.
 *
 * 1. Each tile side is a socket (layer, edge type, part).
 * 2. compat(a, b): the base rules of the layer kinds (baseCompat), minus the recipe's rules.
 * 3. Sockets of the same layer and type with exactly the same partners share a label: the
 *    minimum number of labels for this relation. The biggest group of a type keeps the plain
 *    name (`H_l`), the others get their parts after a `-` (`H_l-corner`): the base type
 *    stays the text before the `-`.
 * 4. faceLinks: one pair per pair of labels whose sockets are compatible.
 */
import type { BuildingConfig, ClosePhase, Face, TileDef } from "../types.ts";
import { normalizeConfig } from "../config/normalize.ts";
import { expandModules } from "./modules.ts";
import { RULES } from "./rules.ts";
import type { LayerSpec, Recipe, Rule, Socket, TileKind } from "./types.ts";

/** Parts whose label keeps the plain name when a rule splits a type (`H_l` stays the wall's). */
const PLAIN_PARTS = new Set(["wall", "path"]);

/**
 * The close phase for layouts with rules: their knots are bigger than the default repair
 * (radius 3) can undo, and storeys / tunnels make big buildings that need more steps.
 * Audited (PLAN.md steps 3-4): cottage 0 unresolved in 240 buildings; tunnel dock / door
 * 1 seed with unresolved cells in 360.
 */
export const STRICT_CLOSE: ClosePhase = {
  kind: "close",
  maxSteps: 600,
  select: "edgeDistance",
  nullBoost: 512,
  margin: 2,
  repairs: 50,
  repairRadius: 6,
};

/** Edge types a child layer shows to its container. */
const OUTWARD = new Set(["out", "outD", "all"]);

/** Edge type a container shows to its children, or null when it holds none. */
function insideType(layer: LayerSpec): string | null {
  if (layer.kind === "ground") return "";
  if (layer.kind === "ring") return "in";
  // A house holds its core (a taller part) in its inside.
  if (layer.kind === "house") return "eq";
  return null;
}

const along = (a: string, b: string) => (a === "l" && b === "r") || (a === "r" && b === "l");

/** Inside one layer: which edge types meet. */
function sameLayer(kind: LayerSpec["kind"], a: string, b: string): boolean {
  switch (kind) {
    case "ground":
      return a === "" && b === "";
    case "ring":
      return along(a, b);
    case "house":
      return along(a, b) || (a === "eq" && b === "eq");
    case "network":
      return a === "in" && b === "in";
    case "filler":
      return a === "all" && b === "all";
  }
}

/** The base rules, from the layer kinds and their nesting. */
export function baseCompat(layers: Map<string, LayerSpec>, a: Socket, b: Socket): boolean {
  const A = layers.get(a.layer)!, B = layers.get(b.layer)!;
  if (A === B) return sameLayer(A.kind, a.type, b.type);
  // Container <-> child: the container's inside meets the child's outward sides.
  if (B.parent === A.id) return a.type === insideType(A) && OUTWARD.has(b.type);
  if (A.parent === B.id) return b.type === insideType(B) && OUTWARD.has(a.type);
  // Siblings: a filler (props) fills around the others' plain outside (not their doors).
  if (A.parent !== undefined && A.parent === B.parent) {
    if (A.kind === "filler" && a.type === "all") return b.type === "out" || b.type === "all";
    if (B.kind === "filler" && b.type === "all") return a.type === "out" || a.type === "all";
  }
  return false;
}

export const socketKey = (s: Socket) => `${s.layer}|${s.type}|${s.part}`;

/** A label and the sockets that carry it. */
export interface LabelGroup {
  label: string;
  layer: string;
  type: string;
  sockets: Socket[];
}

export interface CompileReport {
  layers: LayerSpec[];
  /** The tile kinds, with their sockets (the audit reads a placed tile's sockets here). */
  tiles: TileKind[];
  /** Ids of the rules applied. */
  rules: string[];
  groups: LabelGroup[];
  /** Sockets with no partner at all (a rule removed them all): that side never closes. */
  dead: Socket[];
}

export interface Compiled {
  config: BuildingConfig;
  report: CompileReport;
}

/** Rules of a recipe, by id. Throws on an unknown id. */
function recipeRules(ids: string[] = []): Rule[] {
  return ids.map((id) => {
    const rule = RULES[id];
    if (!rule) throw new Error(`unknown rule ${id} (known: ${Object.keys(RULES).join(", ")})`);
    return rule.forbid;
  });
}

/** Compiles the label groups and links of tile kinds under rules. */
export function compileSockets(layerList: LayerSpec[], tiles: TileKind[], rules: Rule[], allow: Rule[] = []) {
  const layers = new Map(layerList.map((l) => [l.id, l]));
  const sockets = new Map<string, Socket>();
  for (const t of tiles) for (const s of t.sides) if (s) sockets.set(socketKey(s), s);
  const list = [...sockets.values()];

  const both = (r: Rule, a: Socket, b: Socket) => r(a, b) || r(b, a);
  const compat = (a: Socket, b: Socket) =>
    (baseCompat(layers, a, b) || allow.some((r) => both(r, a, b))) && !rules.some((r) => both(r, a, b));
  const partners = new Map(list.map((a) => [socketKey(a), list.filter((b) => compat(a, b)).map(socketKey).sort()]));

  // Group: same layer, same type, same partners.
  const byKey = new Map<string, Socket[]>();
  for (const s of list) {
    const k = `${s.layer}|${s.type}|${partners.get(socketKey(s))!.join(",")}`;
    byKey.set(k, [...(byKey.get(k) ?? []), s]);
  }
  const groups: LabelGroup[] = [];
  const byType = new Map<string, Socket[][]>();
  for (const g of byKey.values()) {
    const k = `${g[0].layer}|${g[0].type}`;
    byType.set(k, [...(byType.get(k) ?? []), g]);
  }
  for (const gs of byType.values()) {
    // The plain name goes to the group of the plain wall (or path), else the biggest; ties: the first socket met.
    const main = (g: Socket[]) => (g.some((s) => PLAIN_PARTS.has(s.part)) ? 1 : 0);
    gs.sort((a, b) => main(b) - main(a) || b.length - a.length || list.indexOf(a[0]) - list.indexOf(b[0]));
    gs.forEach((g, i) => {
      const { layer, type } = g[0];
      const plain = type === "" ? layer : `${layer}_${type}`;
      const parts = [...new Set(g.map((s) => s.part))].join("-");
      groups.push({ label: i === 0 ? plain : `${plain}-${parts}`, layer, type, sockets: g });
    });
  }
  const labelOf = new Map<string, string>();
  groups.forEach((g) => g.sockets.forEach((s) => labelOf.set(socketKey(s), g.label)));

  const links: [string, string][] = [];
  groups.forEach((g, i) => {
    groups.slice(i).forEach((h) => {
      if (compat(g.sockets[0], h.sockets[0])) links.push([g.label, h.label]);
    });
  });
  const dead = list.filter((s) => partners.get(socketKey(s))!.length === 0);
  return { groups, links, labelOf, dead };
}

const FUNCTIONS = [{ func: "lvlAvgSquare", size: 5 }, { func: "lvlAvgSquare", size: 7 }];

/** Compiles a recipe into a normalized BuildingConfig (no drawing: every tile has no variant). */
export function compileRecipe(recipe: Recipe): Compiled {
  const { layers, tiles, allow, forbid } = expandModules(recipe.modules);
  const { groups, links, labelOf, dead } = compileSockets(layers, tiles, [...recipeRules(recipe.rules), ...forbid], allow);
  const ground = new Set(layers.filter((l) => l.kind === "ground").map((l) => l.id));

  // The start tile: a copy of a tile kind under its own name (the editors give each tile type a
  // unique name), its sockets known to the audit.
  if (recipe.start) {
    const from = tiles.find((t) => t.name === recipe.start);
    if (!from) throw new Error(`start: no tile ${recipe.start}`);
    tiles.push({ ...from, name: `${from.name}Start`, start: true });
  }
  const toDef = (t: TileKind): TileDef => ({
    name: t.name,
    layer: t.layer,
    face: t.sides.map((s) => (s ? labelOf.get(socketKey(s))! : null)) as Face,
    weight: t.weight,
    allowMove: true,
    isFrise: t.isFrise,
    color: "",
    ...(t.empty ? { empty: true } : {}),
    functions: FUNCTIONS.map((f) => ({ ...f })),
    variants: [],
  });
  const listFaceKey = tiles.filter((t) => !t.start).map(toDef);
  const startTileOptions = tiles.filter((t) => t.start).map(toDef);
  const edgeFactor: Record<string, number> = {};
  for (const g of groups) edgeFactor[g.label] = recipe.edgeFactor?.[g.label] ?? (ground.has(g.layer) ? 0 : 1);

  const cfg = {
    id: recipe.id,
    name: recipe.name,
    ...(recipe.description ? { description: recipe.description } : {}),
    ...(recipe.game ? { game: true } : {}),
    ...(recipe.sizes ? { sizes: structuredClone(recipe.sizes) } : {}),
    ...(recipe.retryUnresolved ? { retryUnresolved: recipe.retryUnresolved } : {}),
    version: 3,
    phases: structuredClone(recipe.phases),
    growLoopCount: 0,
    endLoopMax: 0,
    edgeFactor,
    faceLinkWeight: {},
    faceLinks: links,
    startTileOptions,
    listTileOptions: [],
    listFaceKey,
    layerColor: {},
    edgeColor: {},
  } as BuildingConfig;
  return { config: normalizeConfig(cfg), report: { layers, tiles, rules: recipe.rules ?? [], groups, dead } };
}
