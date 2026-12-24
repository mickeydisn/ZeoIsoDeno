/** Pure functions on saved tiles (no DOM, no file). */
import type { DeltaData } from "./types.ts";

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
