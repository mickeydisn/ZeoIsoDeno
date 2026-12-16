/**
 * Pure functions on map configs (no DOM): loaded state and dirty files,
 * path edits with the game's defaults, names, and the server's checks.
 */
import { ASSET_CONF_NAME } from "../../../../iso-config/Constant.ts";
import { defaultMapConf, formatMapFile, formatMapFiles, parseMapFiles } from "./conf.ts";
import { MAP_FILES, type MapConf, type MapFileKey, type MapFiles } from "./types.ts";

/** Folder that holds the game's values: opened first, cannot be deleted. */
export const MAP_TEMPLATE = "default";

export interface LoadedMap {
  conf: MapConf;
  /** Text of each file as read or last saved: the dirty check compares against it. */
  saved: Partial<MapFiles>;
  /** What the checks fixed when the files were read. */
  problems: string[];
}

export function loadMap(files: Partial<MapFiles>): LoadedMap {
  const { conf, problems } = parseMapFiles(files);
  return { conf, saved: { ...files }, problems };
}

/** Files whose text would change on save. */
export const dirtyFiles = (m: LoadedMap): MapFileKey[] => MAP_FILES.filter((k) => formatMapFile(k, m.conf) !== m.saved[k]);
export const isDirty = (m: LoadedMap): boolean => dirtyFiles(m).length > 0;

// ---------- path edits ----------

export type Path = readonly (string | number)[];

export function getIn(obj: unknown, path: Path): unknown {
  let cur = obj as Record<string | number, unknown> | undefined;
  for (const k of path) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = cur[k] as Record<string | number, unknown> | undefined;
  }
  return cur;
}

/** A copy of `conf` with the value at `path` set. */
export function setIn<T>(conf: T, path: Path, value: unknown): T {
  const next = structuredClone(conf);
  let cur = next as Record<string | number, unknown>;
  for (const k of path.slice(0, -1)) cur = cur[k] as Record<string | number, unknown>;
  cur[path[path.length - 1]] = structuredClone(value);
  return next;
}

const DEFAULTS = defaultMapConf();

/** The game's value at `path` (undefined when the game has none there, e.g. a new biome). */
export const defaultAt = (path: Path): unknown => structuredClone(getIn(DEFAULTS, path));

/** True when the value at `path` is the game's. */
export const isDefaultAt = (conf: MapConf, path: Path): boolean =>
  JSON.stringify(getIn(conf, path)) === JSON.stringify(getIn(DEFAULTS, path));

/** A copy with the value at `path` back to the game's (no change if the game has none). */
export function resetAt(conf: MapConf, path: Path): MapConf {
  const d = getIn(DEFAULTS, path);
  return d === undefined ? conf : setIn(conf, path, d);
}

/**
 * A number typed in a field: accepts "1/140" style fractions, so the
 * game's frequencies can be typed as written in the code. null = not a number yet.
 */
export function parseNumber(text: string): number | null {
  const t = text.trim();
  const frac = /^(-?\d*\.?\d+(?:e-?\d+)?)\s*\/\s*(-?\d*\.?\d+(?:e-?\d+)?)$/i.exec(t);
  if (frac) {
    const v = Number(frac[1]) / Number(frac[2]);
    return Number.isFinite(v) ? v : null;
  }
  if (!/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

/** Short text of a number for a field: at most 6 significant digits, "1/x" for small frequencies. */
export function shortNumber(v: number): string {
  if (Number.isInteger(v)) return String(v);
  return String(Number(v.toPrecision(6)));
}

// ---------- names ----------

export const isValidName = (name: string): boolean => ASSET_CONF_NAME.test(name);

/** `base`, else `base-2`, `base-3`... not in `taken`. */
export function uniqueName(base: string, taken: Iterable<string>): string {
  const set = new Set(taken);
  const clean = base.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 56) || "map";
  if (!set.has(clean)) return clean;
  for (let i = 2;; i++) if (!set.has(`${clean}-${i}`)) return `${clean}-${i}`;
}

// ---------- server ----------

/**
 * The files to write for a request body `{ files: { world: text, ... } }`, or
 * an error message. Every file must be there and valid: nothing is fixed
 * silently on the server.
 */
export function prepareMapFiles(body: string): { files: MapFiles } | { error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(body);
  } catch (e) {
    return { error: `invalid JSON: ${(e as Error).message}` };
  }
  const files = (raw as { files?: unknown })?.files;
  if (!files || typeof files !== "object") return { error: "expected { files: { world, noise, relief, biomes, items } }" };
  const texts: Partial<MapFiles> = {};
  for (const k of MAP_FILES) {
    const t = (files as Record<string, unknown>)[k];
    if (typeof t !== "string") return { error: `${k}.json: missing` };
    texts[k] = t;
  }
  const { conf, problems } = parseMapFiles(texts);
  if (problems.length) return { error: problems.slice(0, 8).join("; ") + (problems.length > 8 ? ` (+${problems.length - 8} more)` : "") };
  return { files: formatMapFiles(conf) };
}
