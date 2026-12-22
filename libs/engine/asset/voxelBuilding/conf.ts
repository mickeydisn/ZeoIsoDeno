/**
 * The config files of the Voxel Building: kits
 * (iso-config/asset-voxel-building-kit/<kit>.json) and looks (put together from
 * a building of iso-config/building-config, generator/building/assemble). Checks and a stable,
 * diff-friendly format (known keys in a fixed order, one layer and one tile
 * per line): saving an unchanged file rewrites the same bytes.
 */
import { isObject } from "../../core/json.ts";
import { VOXEL_BUILDING_CONF_VERSION } from "../../config/paths.ts";
import { checkTree, formatTree, inlineTree, orderedKeys } from "../voxelEnv/conf.ts";
import { BUILDING_ARCHETYPES } from "./archetypes.ts";
import { isMaterial, type Material, MATERIALS } from "./materials.ts";
import type { KitConf, LayerLook, LookConf, LookPalette, ParamTree, Storeys, TileLook } from "./types.ts";

export { VOXEL_BUILDING_CONF_VERSION };

const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
/** A palette role: a kit's (wall, roof, ...) or a Voxel Environment model's (env.<model>.<role>). */
const ROLE_RE = /^[A-Za-z0-9_.-]{1,64}$/;
const IND = "  ";
/** Most variants of a tile type, and most storeys. */
export const MAX_VARIANTS = 8;
export const MAX_STOREYS = 8;
/** Most colours of one role in a look's palette (colour schemes). */
export const MAX_SCHEMES = 8;


// ---------- kits ----------

export function defaultKit(archetype = "house"): KitConf {
  return { version: VOXEL_BUILDING_CONF_VERSION, archetype, style: "lowpoly", description: "", palette: {}, params: {} };
}

/** A kit file -> the kit and its problems (an empty list: valid). */
export function checkKit(raw: unknown): { conf: KitConf; problems: string[] } {
  const problems: string[] = [];
  const src = isObject(raw) ? raw : (problems.push("not a JSON object"), {} as Record<string, unknown>);
  if (src.version !== VOXEL_BUILDING_CONF_VERSION) problems.push(`version: expected ${VOXEL_BUILDING_CONF_VERSION}`);
  const archetype = typeof src.archetype === "string" ? src.archetype : "";
  const arch = BUILDING_ARCHETYPES.get(archetype);
  if (!arch) problems.push(`archetype: unknown "${archetype}" (${[...BUILDING_ARCHETYPES.keys()].join(", ")})`);
  if (src.style !== undefined && src.style !== "lowpoly") problems.push(`style: only "lowpoly" for now`);
  const description = typeof src.description === "string" ? src.description : "";
  if (src.description !== undefined && typeof src.description !== "string") problems.push("description: must be text");
  const palette: Record<string, string> = {};
  if (src.palette !== undefined && !isObject(src.palette)) problems.push("palette: must be an object");
  for (const [role, c] of Object.entries(isObject(src.palette) ? src.palette : {})) {
    if (typeof c === "string" && COLOR_RE.test(c)) palette[role] = c.toLowerCase();
    else problems.push(`palette.${role}: a colour "#rrggbb"`);
  }
  const materials: Record<string, Material> = {};
  if (src.materials !== undefined && !isObject(src.materials)) problems.push("materials: must be an object");
  for (const [role, m] of Object.entries(isObject(src.materials) ? src.materials : {})) {
    if (isMaterial(m)) materials[role] = m;
    else problems.push(`materials.${role}: one of ${MATERIALS.join(", ")}`);
  }
  const colors: Record<string, LookPalette> = {};
  if (src.colors !== undefined && !isObject(src.colors)) problems.push("colors: must be an object");
  for (const [name, c] of Object.entries(isObject(src.colors) ? src.colors : {})) {
    if (!NAME_RE.test(name)) problems.push(`colors: bad name "${name}"`);
    else colors[name] = checkLookPalette(c, `colors.${name}`, problems) ?? {};
  }
  const in2d = Array.isArray(src.in2d) ? src.in2d.filter((c): c is string => typeof c === "string" && (c === "own" || !!colors[c])) : [];
  if (src.in2d !== undefined && (!Array.isArray(src.in2d) || in2d.length !== src.in2d.length)) problems.push('in2d: names of colors, or "own"');
  const params = checkTree(src.params, arch?.defaults, "params", problems);
  const conf: KitConf = { version: VOXEL_BUILDING_CONF_VERSION, archetype, style: "lowpoly", description, palette, params };
  if (Object.keys(materials).length) conf.materials = materials;
  if (Object.keys(colors).length) conf.colors = colors;
  if (in2d.length) conf.in2d = in2d;
  return { conf, problems };
}

export function formatKit(conf: KitConf): string {
  const arch = BUILDING_ARCHETYPES.get(conf.archetype);
  const roles = orderedKeys(conf.palette, arch?.palette);
  const mats = orderedKeys(conf.materials ?? {}, arch?.palette);
  const palette = roles.length ? `{ ${roles.map((r) => `${JSON.stringify(r)}: ${JSON.stringify(conf.palette[r])}`).join(", ")} }` : "{}";
  return [
    "{",
    `${IND}"version": ${conf.version},`,
    `${IND}"archetype": ${JSON.stringify(conf.archetype)},`,
    `${IND}"style": ${JSON.stringify(conf.style)},`,
    `${IND}"description": ${JSON.stringify(conf.description)},`,
    `${IND}"palette": ${palette},`,
    ...(mats.length ? [`${IND}"materials": { ${mats.map((r) => `${JSON.stringify(r)}: ${JSON.stringify(conf.materials![r])}`).join(", ")} },`] : []),
    ...(conf.colors && Object.keys(conf.colors).length
      ? [`${IND}"colors": {\n${Object.entries(conf.colors).map(([n, p]) => `${IND}${IND}${JSON.stringify(n)}: ${Object.keys(p).length ? inlinePalette(p) : "{}"}`).join(",\n")}\n${IND}},`]
      : []),
    ...(conf.in2d?.length ? [`${IND}"in2d": ${JSON.stringify(conf.in2d)},`] : []),
    `${IND}"params": ${formatTree(conf.params, arch?.defaults, 1)}`,
    "}",
  ].join("\n") + "\n";
}

// ---------- looks ----------

export function defaultLook(building = ""): LookConf {
  return { version: VOXEL_BUILDING_CONF_VERSION, building, description: "", seed: 1, layers: {}, tiles: {} };
}

function checkStoreys(v: unknown, p: string, problems: string[]): Storeys | undefined {
  if (v === undefined) return undefined;
  if (v === "auto") return "auto";
  if (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MAX_STOREYS) return v;
  problems.push(`${p}: "auto" or a number of levels, 0 to ${MAX_STOREYS}`);
  return undefined;
}

function checkVariants(v: unknown, p: string, problems: string[]): number | undefined {
  if (v === undefined) return undefined;
  if (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= MAX_VARIANTS) return v as number;
  problems.push(`${p}: a whole number, 1 to ${MAX_VARIANTS}`);
  return undefined;
}

function checkOverrides(v: unknown, p: string, problems: string[]): ParamTree | undefined {
  if (v === undefined) return undefined;
  const o = checkTree(v, undefined, p, problems);
  return Object.keys(o).length ? o : undefined;
}

/** A look's palette: role -> "#rrggbb" or a list of 1 to MAX_SCHEMES of them. Undefined when empty. */
function checkLookPalette(v: unknown, p: string, problems: string[]): LookPalette | undefined {
  if (v === undefined) return undefined;
  if (!isObject(v)) {
    problems.push(`${p}: must be an object`);
    return undefined;
  }
  const out: LookPalette = {};
  for (const [role, c] of Object.entries(v)) {
    if (!ROLE_RE.test(role)) problems.push(`${p}: bad role name "${role}"`);
    else if (typeof c === "string" && COLOR_RE.test(c)) out[role] = c.toLowerCase();
    else if (Array.isArray(c) && c.length >= 1 && c.length <= MAX_SCHEMES && c.every((x) => typeof x === "string" && COLOR_RE.test(x))) {
      out[role] = c.length === 1 ? (c[0] as string).toLowerCase() : c.map((x) => (x as string).toLowerCase());
    } else problems.push(`${p}.${role}: a colour "#rrggbb" or a list of 1 to ${MAX_SCHEMES} colours`);
  }
  return Object.keys(out).length ? out : undefined;
}

/** A look file -> the look and its problems. */
export function checkLook(raw: unknown): { conf: LookConf; problems: string[] } {
  const problems: string[] = [];
  const src = isObject(raw) ? raw : (problems.push("not a JSON object"), {} as Record<string, unknown>);
  if (src.version !== VOXEL_BUILDING_CONF_VERSION) problems.push(`version: expected ${VOXEL_BUILDING_CONF_VERSION}`);
  const building = typeof src.building === "string" ? src.building : "";
  if (!NAME_RE.test(building)) problems.push("building: a config name of iso-config/building-config");
  const description = typeof src.description === "string" ? src.description : "";
  const seed = src.seed === undefined ? 1 : Number.isInteger(src.seed) ? src.seed as number : (problems.push("seed: an integer"), 1);
  const layers: Record<string, LayerLook> = {};
  if (src.layers !== undefined && !isObject(src.layers)) problems.push("layers: must be an object");
  for (const [name, l] of Object.entries(isObject(src.layers) ? src.layers : {})) {
    const p = `layers.${name}`;
    if (!isObject(l)) {
      problems.push(`${p}: must be an object`);
      continue;
    }
    const kit = typeof l.kit === "string" ? l.kit : "";
    if (!NAME_RE.test(kit)) problems.push(`${p}.kit: a kit name`);
    const out: LayerLook = { kit };
    const st = checkStoreys(l.storeys, `${p}.storeys`, problems), va = checkVariants(l.variants, `${p}.variants`, problems);
    const ov = checkOverrides(l.overrides, `${p}.overrides`, problems);
    const pa = checkLookPalette(l.palette, `${p}.palette`, problems);
    if (st !== undefined) out.storeys = st;
    if (va !== undefined) out.variants = va;
    if (ov) out.overrides = ov;
    if (pa) out.palette = pa;
    layers[name] = out;
  }
  const tiles: Record<string, TileLook> = {};
  if (src.tiles !== undefined && !isObject(src.tiles)) problems.push("tiles: must be an object");
  for (const [name, t] of Object.entries(isObject(src.tiles) ? src.tiles : {})) {
    const p = `tiles.${name}`;
    if (!isObject(t)) {
      problems.push(`${p}: must be an object`);
      continue;
    }
    const out: TileLook = {};
    if (t.kit !== undefined) {
      if (typeof t.kit === "string" && NAME_RE.test(t.kit)) out.kit = t.kit;
      else problems.push(`${p}.kit: a kit name`);
    }
    if (t.skip !== undefined) {
      if (typeof t.skip === "boolean") {
        if (t.skip) out.skip = true;
      } else problems.push(`${p}.skip: true or false`);
    }
    const st = checkStoreys(t.storeys, `${p}.storeys`, problems), va = checkVariants(t.variants, `${p}.variants`, problems);
    const ov = checkOverrides(t.overrides, `${p}.overrides`, problems);
    const pa = checkLookPalette(t.palette, `${p}.palette`, problems);
    if (st !== undefined) out.storeys = st;
    if (va !== undefined) out.variants = va;
    if (ov) out.overrides = ov;
    if (pa) out.palette = pa;
    if (Object.keys(out).length) tiles[name] = out;
  }
  return { conf: { version: VOXEL_BUILDING_CONF_VERSION, building, description, seed, layers, tiles }, problems };
}

const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });

/** A palette on one line, roles sorted. */
const inlinePalette = (p: LookPalette): string =>
  `{ ${Object.keys(p).sort().map((r) => `${JSON.stringify(r)}: ${Array.isArray(p[r]) ? `[${(p[r] as string[]).map((c) => JSON.stringify(c)).join(", ")}]` : JSON.stringify(p[r])}`).join(", ")} }`;

function entryLine(e: LayerLook | TileLook): string {
  const parts: string[] = [];
  if ("kit" in e && e.kit !== undefined) parts.push(`"kit": ${JSON.stringify(e.kit)}`);
  if ("skip" in e && e.skip) parts.push(`"skip": true`);
  if (e.storeys !== undefined) parts.push(`"storeys": ${JSON.stringify(e.storeys)}`);
  if (e.variants !== undefined) parts.push(`"variants": ${e.variants}`);
  if (e.overrides && Object.keys(e.overrides).length) parts.push(`"overrides": ${inlineTree(e.overrides)}`);
  if (e.palette && Object.keys(e.palette).length) parts.push(`"palette": ${inlinePalette(e.palette)}`);
  return parts.length ? `{ ${parts.join(", ")} }` : "{}";
}

function formatMap(entries: Record<string, LayerLook | TileLook>): string {
  const keys = Object.keys(entries).sort(byName);
  if (!keys.length) return "{}";
  return `{\n${keys.map((k) => `${IND}${IND}${JSON.stringify(k)}: ${entryLine(entries[k])}`).join(",\n")}\n${IND}}`;
}

export function formatLook(conf: LookConf): string {
  return [
    "{",
    `${IND}"version": ${conf.version},`,
    `${IND}"building": ${JSON.stringify(conf.building)},`,
    `${IND}"description": ${JSON.stringify(conf.description)},`,
    `${IND}"seed": ${conf.seed},`,
    `${IND}"layers": ${formatMap(conf.layers)},`,
    `${IND}"tiles": ${formatMap(conf.tiles)}`,
    "}",
  ].join("\n") + "\n";
}
