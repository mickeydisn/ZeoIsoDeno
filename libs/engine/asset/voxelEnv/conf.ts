/**
 * The config files of the Voxel Environment: models
 * (iso-config/asset-voxel-env/models/<name>.json) and sheets
 * (iso-config/asset-voxel-env/sheets/<Sheet>.json). Checks and a stable,
 * diff-friendly format: known keys in a fixed order, one sheet row per line,
 * so saving an unchanged file rewrites the same bytes.
 */
import { ARCHETYPES } from "./archetypes.ts";
import { isRange } from "./params.ts";
import type { EnvStyle, ModelConf, ParamTree, ParamValue, SheetConf, SheetRow } from "./types.ts";

import { VOXEL_ENV_CONF_VERSION } from "../../config/paths.ts";
export { VOXEL_ENV_CONF_VERSION };
export const ENV_STYLES: readonly [EnvStyle, string][] = [
  ["lowpoly", "Low poly: flat facets (the biome assets)"],
  ["rounded", "Rounded boxes (the Voxel Rigger), later"],
  ["voxel", "Voxel grid, later"],
];
const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const IND = "  ";

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

// ---------- params ----------

export function checkTree(raw: unknown, defs: ParamTree | undefined, path: string, problems: string[]): ParamTree {
  const out: ParamTree = {};
  if (!isObj(raw)) {
    if (raw !== undefined) problems.push(`${path}: must be an object`);
    return out;
  }
  for (const [k, v] of Object.entries(raw)) {
    const p = `${path}.${k}`, def = defs?.[k];
    if (defs && def === undefined) {
      problems.push(`${p}: unknown parameter`);
      continue;
    }
    if (isObj(v)) {
      if (def !== undefined && !isObj(def)) problems.push(`${p}: must be a value, not a group`);
      else out[k] = checkTree(v, def as ParamTree | undefined, p, problems);
      continue;
    }
    if (def !== undefined && isObj(def)) {
      problems.push(`${p}: must be a group of parameters`);
      continue;
    }
    if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    else if (isRange(v) && Number.isFinite(v[0]) && Number.isFinite(v[1])) {
      if (v[0] > v[1]) problems.push(`${p}: range [min, max] with min > max`);
      out[k] = [v[0], v[1]];
    } else if (typeof v === "string" || typeof v === "boolean") out[k] = v;
    else problems.push(`${p}: a number, a range [min, max], a text or true / false`);
  }
  return out;
}

/** Keys of `tree` in a fixed order: the archetype's first (its defaults' order), then the others by name. */
export function orderedKeys(tree: object, defs?: object): string[] {
  const known = defs ? Object.keys(defs).filter((k) => k in tree) : [];
  return [...known, ...Object.keys(tree).filter((k) => !known.includes(k)).sort()];
}

const leaf = (v: ParamValue): string => (Array.isArray(v) ? `[${v[0]}, ${v[1]}]` : JSON.stringify(v));

export function formatTree(tree: ParamTree, defs: ParamTree | undefined, depth: number): string {
  const keys = orderedKeys(tree, defs);
  if (!keys.length) return "{}";
  const pad = IND.repeat(depth + 1);
  const body = keys.map((k) => {
    const v = tree[k];
    const text = isObj(v) ? formatTree(v as ParamTree, isObj(defs?.[k]) ? defs![k] as ParamTree : undefined, depth + 1) : leaf(v as ParamValue);
    return `${pad}${JSON.stringify(k)}: ${text}`;
  });
  return `{\n${body.join(",\n")}\n${IND.repeat(depth)}}`;
}

// ---------- models ----------

export function defaultModel(archetype = "block"): ModelConf {
  return { version: VOXEL_ENV_CONF_VERSION, archetype, style: "lowpoly", description: "", palette: {}, params: {} };
}

/** A model file -> the model and its problems (an empty list: valid). */
export function checkModel(raw: unknown): { conf: ModelConf; problems: string[] } {
  const problems: string[] = [];
  const src = isObj(raw) ? raw : (problems.push("not a JSON object"), {} as Record<string, unknown>);
  if (src.version !== VOXEL_ENV_CONF_VERSION) problems.push(`version: expected ${VOXEL_ENV_CONF_VERSION}`);
  const archetype = typeof src.archetype === "string" ? src.archetype : "";
  const arch = ARCHETYPES.get(archetype);
  if (!arch) problems.push(`archetype: unknown "${archetype}" (${[...ARCHETYPES.keys()].join(", ")})`);
  const style = ENV_STYLES.some(([s]) => s === src.style) ? src.style as EnvStyle : "lowpoly";
  if (src.style !== undefined && style !== src.style) problems.push(`style: one of ${ENV_STYLES.map(([s]) => s).join(", ")}`);
  const description = typeof src.description === "string" ? src.description : "";
  if (src.description !== undefined && typeof src.description !== "string") problems.push("description: must be text");
  const palette: Record<string, string> = {};
  if (src.palette !== undefined && !isObj(src.palette)) problems.push("palette: must be an object");
  for (const [role, c] of Object.entries(isObj(src.palette) ? src.palette : {})) {
    if (typeof c === "string" && COLOR_RE.test(c)) palette[role] = c.toLowerCase();
    else problems.push(`palette.${role}: a colour "#rrggbb"`);
  }
  const params = checkTree(src.params, arch?.defaults, "params", problems);
  return { conf: { version: VOXEL_ENV_CONF_VERSION, archetype, style, description, palette, params }, problems };
}

export function formatModel(conf: ModelConf): string {
  const arch = ARCHETYPES.get(conf.archetype);
  const roles = orderedKeys(conf.palette, arch?.palette);
  const palette = roles.length ? `{ ${roles.map((r) => `${JSON.stringify(r)}: ${JSON.stringify(conf.palette[r])}`).join(", ")} }` : "{}";
  return [
    "{",
    `${IND}"version": ${conf.version},`,
    `${IND}"archetype": ${JSON.stringify(conf.archetype)},`,
    `${IND}"style": ${JSON.stringify(conf.style)},`,
    `${IND}"description": ${JSON.stringify(conf.description)},`,
    `${IND}"palette": ${palette},`,
    `${IND}"params": ${formatTree(conf.params, arch?.defaults, 1)}`,
    "}",
  ].join("\n") + "\n";
}

// ---------- sheets ----------

/** A sheet file -> the sheet and its problems. */
export function checkSheet(raw: unknown): { conf: SheetConf; problems: string[] } {
  const problems: string[] = [];
  const src = isObj(raw) ? raw : (problems.push("not a JSON object"), {} as Record<string, unknown>);
  if (src.version !== VOXEL_ENV_CONF_VERSION) problems.push(`version: expected ${VOXEL_ENV_CONF_VERSION}`);
  const out = typeof src.out === "string" ? src.out : "";
  if (!/^([A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.png$/.test(out)) problems.push(`out: a PNG path under img/asset-gen, e.g. "voxel-env/VoxTree.png"`);
  const rows: SheetRow[] = [];
  const seen = new Set<string>();
  if (!Array.isArray(src.rows)) problems.push("rows: must be a list");
  (Array.isArray(src.rows) ? src.rows : []).forEach((r, i) => {
    const p = `rows[${i}]`;
    if (!isObj(r)) return problems.push(`${p}: must be an object`);
    const label = typeof r.label === "string" ? r.label : "";
    const model = typeof r.model === "string" ? r.model : "";
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(label)) problems.push(`${p}.label: letters, digits, _ and -`);
    else if (seen.has(label)) problems.push(`${p}.label: "${label}" twice`);
    seen.add(label);
    if (!NAME_RE.test(model)) problems.push(`${p}.model: a model name`);
    const seed = Number.isInteger(r.seed) ? r.seed as number : (problems.push(`${p}.seed: an integer`), 0);
    const row: SheetRow = { label, model, seed };
    if (r.overrides !== undefined) {
      const o = checkTree(r.overrides, undefined, `${p}.overrides`, problems);
      if (Object.keys(o).length) row.overrides = o;
    }
    if (r.off !== undefined && typeof r.off !== "boolean") problems.push(`${p}.off: true or false`);
    if (r.off === true) row.off = true;
    rows.push(row);
  });
  return { conf: { version: VOXEL_ENV_CONF_VERSION, out, rows }, problems };
}

/** One line of JSON for an overrides tree, keys by name. */
export function inlineTree(t: ParamTree): string {
  const keys = Object.keys(t).sort();
  return `{ ${keys.map((k) => `${JSON.stringify(k)}: ${isObj(t[k]) ? inlineTree(t[k] as ParamTree) : leaf(t[k] as ParamValue)}`).join(", ")} }`;
}

export function formatSheet(conf: SheetConf): string {
  const rows = conf.rows.map((r) => {
    const parts = [`"label": ${JSON.stringify(r.label)}`, `"model": ${JSON.stringify(r.model)}`, `"seed": ${r.seed}`];
    if (r.overrides && Object.keys(r.overrides).length) parts.push(`"overrides": ${inlineTree(r.overrides)}`);
    if (r.off) parts.push(`"off": true`);
    return `${IND}${IND}{ ${parts.join(", ")} }`;
  });
  return [
    "{",
    `${IND}"version": ${conf.version},`,
    `${IND}"out": ${JSON.stringify(conf.out)},`,
    rows.length ? `${IND}"rows": [\n${rows.join(",\n")}\n${IND}]` : `${IND}"rows": []`,
    "}",
  ].join("\n") + "\n";
}
