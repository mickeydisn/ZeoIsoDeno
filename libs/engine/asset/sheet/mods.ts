/** Sheet Editor modifiers: their values, ranges and how two of them combine. Pure. */
import { clampNum, type NumRange } from "../../core/num.ts";
import type { Mirror, Mods, SheetMods } from "./types.ts";
import { asRecord } from "../../core/json.ts";

export const RANGE = {
  offset: { min: -400, max: 400, integer: true },
  /** 4 decimals: a cell's part of a scale shared by its row (rebalanceSheetMods) stays exact. */
  scale: { min: 0.1, max: 4, decimals: 4 },
  hue: { min: -180, max: 180, integer: true },
  tone: { min: -100, max: 100, integer: true },
} satisfies Record<string, NumRange>;

export const MIRRORS: readonly [Mirror, string][] = [
  [0, "None"],
  [1, "Left half to right"],
  [2, "Right half to left"],
];

export const defaultMods = (): Mods => ({
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  flipH: false,
  mirror: 0,
  hue: 0,
  sat: 0,
  con: 0,
  bri: 0,
});

/** "left" / "right" on disk, 1 / 2 in memory. */
function mirrorOf(raw: unknown): Mirror {
  if (raw === 1 || raw === "left") return 1;
  if (raw === 2 || raw === "right") return 2;
  return 0;
}

/** Modifiers from a stored (snake_case) or in-memory (camelCase) value; missing keys are defaults. */
export function normalizeMods(raw: unknown): Mods {
  const r = asRecord(raw);
  return {
    offsetX: clampNum(r.offset_x ?? r.offsetX, RANGE.offset, 0),
    offsetY: clampNum(r.offset_y ?? r.offsetY, RANGE.offset, 0),
    scale: clampNum(r.scale, RANGE.scale, 1),
    scaleX: clampNum(r.scale_x ?? r.scaleX, RANGE.scale, 1),
    scaleY: clampNum(r.scale_y ?? r.scaleY, RANGE.scale, 1),
    flipH: (r.flip_h ?? r.flipH) === true,
    mirror: mirrorOf(r.mirror),
    hue: clampNum(r.hue, RANGE.hue, 0),
    sat: clampNum(r.sat, RANGE.tone, 0),
    con: clampNum(r.con, RANGE.tone, 0),
    bri: clampNum(r.bri, RANGE.tone, 0),
  };
}

export function isDefaultMods(m: Mods): boolean {
  const d = defaultMods();
  return (Object.keys(d) as (keyof Mods)[]).every((k) => m[k] === d[k]);
}

export const hasColour = (m: Mods): boolean => m.hue !== 0 || m.sat !== 0 || m.con !== 0 || m.bri !== 0;

/**
 * `outer` then `inner` (sheet, then row, then cell): shifts and colours add,
 * scales multiply, flips toggle, and the inner mirror wins when it has one.
 */
export function combineMods(outer: Mods, inner: Mods): Mods {
  return {
    offsetX: outer.offsetX + inner.offsetX,
    offsetY: outer.offsetY + inner.offsetY,
    scale: outer.scale * inner.scale,
    scaleX: outer.scaleX * inner.scaleX,
    scaleY: outer.scaleY * inner.scaleY,
    flipH: outer.flipH !== inner.flipH,
    mirror: inner.mirror || outer.mirror,
    hue: clampNum(outer.hue + inner.hue, RANGE.hue, 0),
    sat: clampNum(outer.sat + inner.sat, RANGE.tone, 0),
    con: clampNum(outer.con + inner.con, RANGE.tone, 0),
    bri: clampNum(outer.bri + inner.bri, RANGE.tone, 0),
  };
}

export const emptySheetMods = (): SheetMods => ({ sheet: defaultMods(), rows: {}, cells: {}, layers: {}, tiles: {}, derive: {} });
