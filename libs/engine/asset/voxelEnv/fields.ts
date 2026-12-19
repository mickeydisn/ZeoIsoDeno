/**
 * The field spec of a model: one entry per parameter of its archetype, made
 * from the archetype's defaults (so a new parameter shows up by itself), with
 * a step and a help line by parameter name. The app's inspector, its checks
 * and the tests use it.
 */
import { ARCHETYPES } from "./archetypes.ts";
import { isRange } from "./params.ts";
import type { ParamTree, ParamValue } from "./types.ts";

export type FieldKind = "number" | "text" | "bool";

export interface EnvField {
  /** Path in `params`, e.g. ["crown", "size"]. */
  path: string[];
  kind: FieldKind;
  /** The archetype's default (a number, a range, a text or a boolean). */
  def: ParamValue;
  step: number;
  /** Whole numbers only (counts, sides). */
  int: boolean;
  help: string;
}

/** A group of fields: the top-level key of the params ("" for loose values). */
export interface EnvFieldGroup {
  key: string;
  fields: EnvField[];
}

const INT_KEYS = new Set(["count", "sides", "segments", "parts", "detail", "cuts", "petals", "levels"]);

/** Help by parameter name (the last key of its path). Units: tiles, levels, degrees. */
export const FIELD_HELP: Record<string, string> = {
  height: "height, in levels (1 level = 78 px, about 1 tile)",
  radius: "radius, in tiles",
  taper: "0 = straight, 1 = to a point at the top",
  bend: "how far the top leans, in tiles",
  sides: "faces around (more = rounder)",
  segments: "pieces of the trunk (more = smoother bend)",
  count: "how many",
  start: "where they start along the trunk (0 foot, 1 top)",
  end: "where they end along the trunk",
  angle: "degrees from the vertical",
  length: "length, in tiles",
  tip: "radius of the piece at each branch's tip (0 = none)",
  tipTall: "height / width of the tip pieces",
  shape: "egg, ball or box",
  role: "colour role of the palette",
  size: "size (radius), in tiles",
  tall: "height / width",
  lift: "how high the crown sits on the trunk (part of its height)",
  spread: "how far the other pieces are from the main one",
  drop: "how much lower the other pieces are",
  shrink: "size of the other pieces (part of the main one)",
  top: "flat top radius (part of the radius)",
  bottom: "flat bottom radius (part of the radius)",
  belly: "height of the widest ring (0..1)",
  twist: "twist of the facets, degrees per ring",
  detail: "0: 20 faces, 1: 80 faces",
  jitter: "random change of the shape",
  rise: "rise, in levels or degrees",
  faceJitter: "random light change per face",
  heightAO: "darker at the foot (0 none, 1 black)",
  base: "radius of the lowest tier, in tiles",
  skirt: "where a tier is widest (part of its height)",
  overlap: "how much tiers overlap",
  inner: "radius under a tier (part of its radius)",
  wobble: "random offset of the tiers",
  droop: "how much the fronds bend down, degrees in all",
  width: "width, in tiles",
  thick: "thickness, in tiles",
  parts: "pieces of each frond",
  out: "how far the arm goes out, in tiles",
  up: "how high the arm goes up, in tiles",
  low: "lowest arm (part of the height)",
  high: "highest arm (part of the height)",
  stretch: "length / width of each block",
  cuts: "bevel cuts on the top edges (more = rounder)",
  bevel: "depth of the cuts",
  tilt: "slope of the cuts, degrees",
  under: "cuts on the foot edges (round pebbles)",
  sink: "how deep the blocks sit in the ground (part of their height)",
  lower: "height of the other blocks (part of the main one)",
  vary: "random size change of the other blocks",
  scatter: "radius of the area where the feet are, in tiles",
  gap: "least distance between two feet, in tiles",
  thin: "flatness of the leaves (0 flat)",
  lean: "lean, in degrees",
  kind: "the kind (see the archetype)",
  open: "opening of the petals, degrees",
  growth: "growth stage, 0 -> 1",
  bulge: "node rings (part of the radius)",
};

const stepOf = (key: string, v: number): number => (INT_KEYS.has(key) ? 1 : Math.abs(v) >= 10 ? 1 : 0.01);

function collect(tree: ParamTree, path: string[], out: EnvField[], help: Record<string, string> = FIELD_HELP) {
  for (const [k, v] of Object.entries(tree)) {
    const p = [...path, k];
    if (v && typeof v === "object" && !Array.isArray(v)) {
      collect(v as ParamTree, p, out, help);
      continue;
    }
    const value = v as ParamValue;
    const kind: FieldKind = typeof value === "string" ? "text" : typeof value === "boolean" ? "bool" : "number";
    const num = typeof value === "number" ? value : isRange(value) ? value[1] : 0;
    out.push({ path: p, kind, def: value, step: stepOf(k, num), int: INT_KEYS.has(k), help: help[k] ?? FIELD_HELP[k] ?? "" });
  }
}

/** The fields of an archetype, grouped by their top-level key (loose values first, in group ""). */
export function archetypeFields(archetype: string): EnvFieldGroup[] {
  const arch = ARCHETYPES.get(archetype);
  return arch ? fieldsOf(arch.defaults) : [];
}

/** The fields of a tree of defaults (any generator's), grouped by their top-level key. */
export function fieldsOf(defaults: ParamTree, help: Record<string, string> = FIELD_HELP): EnvFieldGroup[] {
  const all: EnvField[] = [];
  collect(defaults, [], all, help);
  const groups: EnvFieldGroup[] = [];
  for (const f of all) {
    const key = f.path.length > 1 ? f.path[0] : "";
    let g = groups.find((x) => x.key === key);
    if (!g) groups.push(g = { key, fields: [] });
    g.fields.push(f);
  }
  return groups.sort((a, b) => (a.key === "" ? -1 : b.key === "" ? 1 : 0));
}

/** The value at `path` of a tree (undefined when missing). */
export function getParam(tree: ParamTree, path: string[]): ParamValue | undefined {
  let t: ParamValue | ParamTree | undefined = tree;
  for (const k of path) {
    if (!t || typeof t !== "object" || Array.isArray(t)) return undefined;
    t = (t as ParamTree)[k];
  }
  return t as ParamValue | undefined;
}

/** A copy of `tree` with `path` set to `value`, or removed (undefined), empty groups dropped. */
export function setParam(tree: ParamTree, path: string[], value: ParamValue | undefined): ParamTree {
  const [k, ...rest] = path;
  const out: ParamTree = { ...tree };
  if (!rest.length) {
    if (value === undefined) delete out[k];
    else out[k] = value;
    return out;
  }
  const cur = out[k];
  const child = setParam(cur && typeof cur === "object" && !Array.isArray(cur) ? cur as ParamTree : {}, rest, value);
  if (Object.keys(child).length) out[k] = child;
  else delete out[k];
  return out;
}
