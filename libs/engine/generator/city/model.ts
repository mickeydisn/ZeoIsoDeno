/**
 * Pure functions on city configs (no DOM): edits, defaults, names, checks.
 */
import { ASSET_CONF_NAME } from "../../../../../IsoConf/Constant.ts";
import {
  CITY_COUNT_FIELD,
  CITY_SECTIONS,
  type CityConf,
  type CityField,
  type CitySectionKey,
  checkCityConf,
  defaultCityConf,
  formatCityConf,
} from "../../../../../IsoGame/map/generator/city/cityConf.ts";
import { clampNum } from "../../core/num.ts";
import { TERRAIN_RANGES, type TerrainParams } from "./sim/terrain.ts";

export type FieldPath = { section: CitySectionKey | null; key: string };

/** The field spec of a path (section null = top level). */
export function fieldOf(path: FieldPath): CityField | undefined {
  if (path.section === null) return path.key === "count" ? CITY_COUNT_FIELD : undefined;
  return CITY_SECTIONS.find((s) => s.key === path.section)?.fields.find((f) => f.key === path.key);
}

export function getField(conf: CityConf, path: FieldPath): unknown {
  if (path.section === null) return (conf as unknown as Record<string, unknown>)[path.key];
  return (conf[path.section] as unknown as Record<string, unknown>)[path.key];
}

/** A copy of `conf` with one field set. */
export function setField(conf: CityConf, path: FieldPath, value: unknown): CityConf {
  const next = structuredClone(conf);
  if (path.section === null) (next as unknown as Record<string, unknown>)[path.key] = value;
  else (next[path.section] as unknown as Record<string, unknown>)[path.key] = structuredClone(value);
  return next;
}

const DEFAULTS = defaultCityConf();

/** True when the field holds the game's default value. */
export function isDefault(conf: CityConf, path: FieldPath): boolean {
  return JSON.stringify(getField(conf, path)) === JSON.stringify(getField(DEFAULTS, path));
}

export function defaultValue(path: FieldPath): unknown {
  return structuredClone(getField(DEFAULTS, path));
}

/** A copy of `conf` with one section back to the game's defaults. */
export function resetSection(conf: CityConf, section: CitySectionKey): CityConf {
  const next = structuredClone(conf);
  (next as unknown as Record<string, unknown>)[section] = structuredClone(DEFAULTS[section]);
  return next;
}

/** A typed number for a field: clamped to its range, rounded when whole. */
export function fieldNumber(field: CityField, text: string, fallback: number): number {
  return clampNum(text, { min: field.min ?? -Infinity, max: field.max ?? Infinity, integer: field.kind === "int" }, fallback);
}

// ---------- colours ----------

export const rgbToHex = (c: readonly number[]): string =>
  "#" + c.slice(0, 3).map((v) => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, "0")).join("");

export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

// ---------- files ----------

export const isValidName = (name: string): boolean => ASSET_CONF_NAME.test(name);

/** `base`, else `base-2`, `base-3`... not in `taken`. */
export function uniqueName(base: string, taken: Iterable<string>): string {
  const set = new Set(taken);
  const clean = base.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 56) || "city";
  if (!set.has(clean)) return clean;
  for (let i = 2;; i++) if (!set.has(`${clean}-${i}`)) return `${clean}-${i}`;
}

export interface LoadedConf {
  conf: CityConf;
  /** Text of the file as read or last saved: the dirty check compares against it. */
  savedText: string;
  /** What checkCityConf fixed when the file was read. */
  problems: string[];
}

export function loadConfText(text: string): LoadedConf {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    const { conf } = checkCityConf({});
    return { conf, savedText: text, problems: [`invalid JSON: ${(e as Error).message}`] };
  }
  const { conf, problems } = checkCityConf(raw);
  return { conf, savedText: text, problems };
}

export const isDirty = (c: LoadedConf): boolean => formatCityConf(c.conf) !== c.savedText;

// ---------- checks shown next to the fields ----------

/** Building types of the config the game's registry does not know (the game skips them). */
export function unknownBuildTypes(conf: CityConf, known: readonly string[]): string[] {
  if (!known.length) return [];
  return [...new Set(conf.mainBuilding.buildList.filter((t) => !known.includes(t)))];
}

// ---------- preview terrain ----------

export function clampTerrain(p: Partial<TerrainParams>, fallback: TerrainParams): TerrainParams {
  const out = { ...fallback };
  for (const key of Object.keys(TERRAIN_RANGES) as (keyof typeof TERRAIN_RANGES)[]) {
    const r = TERRAIN_RANGES[key];
    out[key] = clampNum(p[key], { min: r.min, max: r.max, integer: r.step >= 1 }, fallback[key]);
  }
  out.map = typeof p.map === "string" && ASSET_CONF_NAME.test(p.map) ? p.map : fallback.map;
  return out;
}

// ---------- config files (the server reads and writes them) ----------

/** `{ id, name }` of each `buildingConfigRegistry.set("id", { ... name: "..." })`. */
export function parseBuildingRegistry(source: string): { id: string; name: string }[] {
  const out: { id: string; name: string }[] = [];
  const re = /buildingConfigRegistry\.set\(\s*"([^"]+)",\s*\{[\s\S]*?\bname:\s*"([^"]*)"/g;
  for (const m of source.matchAll(re)) out.push({ id: m[1], name: m[2] });
  return out;
}

/**
 * The text to write for a request body, or an error message. The body must
 * be a complete, valid config: nothing is fixed silently on the server.
 */
export function prepareConfig(body: string): { text: string } | { error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch (e) {
    return { error: `invalid JSON: ${(e as Error).message}` };
  }
  const { conf, problems } = checkCityConf(raw);
  if (problems.length) return { error: problems.join("; ") };
  return { text: formatCityConf(conf) };
}
