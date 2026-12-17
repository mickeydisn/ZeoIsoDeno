/**
 * Pure functions on saved worlds (no DOM, no file): names, the world_meta
 * table, the saved tile data, chunk ranges.
 */
import { ASSET_CONF_NAME } from "../config/paths.ts";
import { MAP_FILES, type MapFiles } from "../generator/map/types.ts";
import type { ChunkSummary, DeltaData, WorldMeta } from "./types.ts";

/** The game's own db (iso-game/map/persistence SERVER_DB_PATH): always listed first, never deleted. */
export const WORLD_DEFAULT = "default";

/** A world name is its file name: letters, digits, _ and -. */
export const isValidWorldName = (name: string): boolean =>
  ASSET_CONF_NAME.test(name);

/** Keys of the world_meta table. */
const META_KEYS = {
  mapConfig: "mapConfig",
  mapFiles: "mapFiles",
  description: "description",
  createdAt: "createdAt",
} as const;

/** WorldMeta from the rows of world_meta. A world without them (the game's db) uses the default map config, read live. */
export function metaFromRows(
  rows: Record<string, string>,
  fallbackConfig = WORLD_DEFAULT,
): WorldMeta {
  let mapFiles: Partial<MapFiles> | null = null;
  if (rows[META_KEYS.mapFiles]) {
    try {
      const raw = JSON.parse(rows[META_KEYS.mapFiles]);
      if (raw && typeof raw === "object") {
        mapFiles = {};
        for (const k of MAP_FILES) {
          if (typeof raw[k] === "string") mapFiles[k] = raw[k];
        }
      }
    } catch {
      mapFiles = null;
    }
  }
  return {
    mapConfig: rows[META_KEYS.mapConfig] || fallbackConfig,
    mapFiles,
    description: rows[META_KEYS.description] ?? "",
    createdAt: rows[META_KEYS.createdAt] ?? "",
  };
}

/** The rows of world_meta for a WorldMeta. */
export function metaToRows(meta: WorldMeta): Record<string, string> {
  const rows: Record<string, string> = {
    [META_KEYS.mapConfig]: meta.mapConfig,
    [META_KEYS.description]: meta.description,
    [META_KEYS.createdAt]: meta.createdAt,
  };
  if (meta.mapFiles) rows[META_KEYS.mapFiles] = JSON.stringify(meta.mapFiles);
  return rows;
}

/**
 * The saved data of a tile, as Tile.applyDelta reads it: `{ data: {...} }`
 * or the data itself, x and y left out. Null when there is nothing in it.
 */
export function deltaData(raw: unknown): DeltaData | null {
  if (!raw || typeof raw !== "object") return null;
  const src =
    ("data" in raw && (raw as { data: unknown }).data &&
        typeof (raw as { data: unknown }).data === "object")
      ? (raw as { data: Record<string, unknown> }).data
      : raw as Record<string, unknown>;
  const out: DeltaData = {};
  if (typeof src.lvl === "number" && Number.isFinite(src.lvl)) {
    out.lvl = src.lvl;
  }
  if (
    Array.isArray(src.color) || (src.color && typeof src.color === "object")
  ) {
    const c = Array.from(Object.values(src.color as Record<string, number>))
      .map(Number);
    if (c.length >= 3 && c.every(Number.isFinite)) out.color = c.slice(0, 4);
  }
  if (typeof src.isBlock === "boolean") out.isBlock = src.isBlock;
  if (typeof src.isFrise === "boolean") out.isFrise = src.isFrise;
  if (Array.isArray(src.items)) out.items = src.items;
  if (src.itemsBox !== undefined) out.itemsBox = src.itemsBox;
  return Object.keys(out).length ? out : null;
}

/** One line on a saved tile: what the game changed on it. */
export function deltaSummary(d: DeltaData | null): string {
  if (!d) return "saved, no data";
  const parts: string[] = [];
  if (d.lvl !== undefined) {
    parts.push(`lvl ${Number.isInteger(d.lvl) ? d.lvl : d.lvl.toFixed(1)}`);
  }
  if (d.color) parts.push(`colour ${d.color.slice(0, 3).join(",")}`);
  if (d.isBlock) parts.push("block");
  if (d.isFrise) parts.push("frise");
  if (d.items) {
    parts.push(`${d.items.length} item${d.items.length === 1 ? "" : "s"}`);
  }
  if (d.itemsBox !== undefined) parts.push("items box");
  return parts.join(" · ");
}

/**
 * Keys of the saved items of a tile that the generator did not put there:
 * the generator puts at most one item (`genKey`, null for none) on a tile,
 * every other saved item was added in the game.
 */
export function customItemKeys(
  d: DeltaData | null,
  genKey: string | null,
): string[] {
  if (!d?.items) return [];
  const out: string[] = [];
  for (const it of d.items) {
    const key = it && typeof it === "object"
      ? (it as { key?: unknown }).key
      : undefined;
    if (typeof key === "string" && key !== genKey) out.push(key);
  }
  return out;
}

/** Chunk index of a world tile coordinate. */
export const chunkOf = (v: number, chunkSize: number): number =>
  Math.floor(v / chunkSize);

/** Chunks c0..c1 (inclusive) that hold tiles [v0, v1). */
export const chunkSpan = (
  v0: number,
  v1: number,
  chunkSize: number,
): [number, number] => [chunkOf(v0, chunkSize), chunkOf(v1 - 1, chunkSize)];

/** The rectangle of world tiles [x0, x1) × [y0, y1) that holds every saved chunk, or null. */
export function savedBounds(
  chunks: readonly ChunkSummary[],
  chunkSize: number,
): { x0: number; y0: number; x1: number; y1: number } | null {
  if (!chunks.length) return null;
  let cx0 = Infinity, cy0 = Infinity, cx1 = -Infinity, cy1 = -Infinity;
  for (const c of chunks) {
    cx0 = Math.min(cx0, c.cx);
    cy0 = Math.min(cy0, c.cy);
    cx1 = Math.max(cx1, c.cx);
    cy1 = Math.max(cy1, c.cy);
  }
  return {
    x0: cx0 * chunkSize,
    y0: cy0 * chunkSize,
    x1: (cx1 + 1) * chunkSize,
    y1: (cy1 + 1) * chunkSize,
  };
}

/** Totals of a chunk list. */
export function chunkTotals(
  chunks: readonly ChunkSummary[],
): { chunks: number; tiles: number; withData: number } {
  return {
    chunks: chunks.length,
    tiles: chunks.reduce((t, c) => t + c.tiles, 0),
    withData: chunks.reduce((t, c) => t + c.withData, 0),
  };
}

/** Puts the default world first, the others by name. */
export const compareWorlds = (
  a: string,
  b: string,
): number => (a === WORLD_DEFAULT
  ? -1
  : b === WORLD_DEFAULT
  ? 1
  : a.localeCompare(b));
