/**
 * Sheet Editor model: how the sheet / row / cell levels combine, the tile iso and
 * derived rows of a sheet. The modifiers are in mods.ts, the cells in cells.ts,
 * the file format in format.ts.
 * Pure (no DOM): used by the browser, the server (configFiles.ts) and the tests.
 */
import type { Mods, Scope, SheetMods } from "./types.ts";
import { defaultTileIso, normalizeTileIso, sameTileIso, type TileIsoConf, tileIsoMasks } from "../tileIso/model.ts";
import { SHEET_COL_DIRS } from "../tileIso/tileIsoConfig.ts";
import { canDerive, DERIVE_KINDS, type DeriveKind, type DerivedRow, derivedTileIso } from "../tileIso/derive.ts";
import { combineMods, defaultMods, isDefaultMods, normalizeMods } from "./mods.ts";
import { byNumber, cellKey } from "./cells.ts";

/** The tile iso of row `row`: its own, else a cube. */
export const tileOfRow = (s: SheetMods | undefined, row: number): TileIsoConf =>
  s?.tiles?.[String(row)] ? normalizeTileIso(s.tiles[String(row)]) : defaultTileIso();

/** Sets the tile iso of a row (a cube is stored as none). False when nothing changed. */
export function setTileOfRow(s: SheetMods, row: number, conf: TileIsoConf): boolean {
  if (sameTileIso(tileOfRow(s, row), conf)) return false;
  if (sameTileIso(conf, defaultTileIso())) delete s.tiles[String(row)];
  else s.tiles[String(row)] = normalizeTileIso(conf);
  return true;
}

/** The rows row `row` (a slope or a wall) derives ([] when none, or when its form cannot). */
export const deriveOfRow = (s: SheetMods | undefined, row: number): DeriveKind[] => {
  const form = tileOfRow(s, row).form;
  return (s?.derive?.[String(row)] ?? []).filter((k) => canDerive(form, k));
};

/** Sets the rows row `row` derives (kept in DERIVE_KINDS order). False when nothing changed. */
export function setDeriveOfRow(s: SheetMods, row: number, kinds: DeriveKind[]): boolean {
  const next = DERIVE_KINDS.map(([k]) => k).filter((k) => kinds.includes(k));
  const key = String(row);
  if (JSON.stringify(s.derive?.[key] ?? []) === JSON.stringify(next)) return false;
  s.derive ??= {};
  if (next.length) s.derive[key] = next;
  else delete s.derive[key];
  return true;
}

/**
 * The derived rows of a sheet of `rows` source rows, in the order they are
 * drawn under them: by source row, then DERIVE_KINDS.
 */
export function derivedRows(s: SheetMods | undefined, rows: number): DerivedRow[] {
  const out: DerivedRow[] = [];
  for (const key of Object.keys(s?.derive ?? {}).sort(byNumber)) {
    const from = Number(key);
    if (from >= rows) continue;
    const src = tileOfRow(s, from);
    for (const kind of deriveOfRow(s, from)) out.push({ from, kind, source: src.form, conf: derivedTileIso(src, kind) });
  }
  return out;
}

/** Direction of column `col`, as the game's default / 8axes layouts cut a row. */
export const colDir = (col: number): string => SHEET_COL_DIRS[col % SHEET_COL_DIRS.length];

/** What applies to cell (row, col): sheet, then its row, then the cell itself. */
export function effectiveMods(s: SheetMods | undefined, row: number, col: number): Mods {
  if (!s) return defaultMods();
  let m = s.sheet;
  const r = s.rows[String(row)];
  if (r) m = combineMods(m, r);
  const c = s.cells[cellKey(row, col)];
  if (c) m = combineMods(m, c);
  return m;
}

/** Keys that add up through the levels, and keys that multiply. */
const ADD_KEYS = ["offsetX", "offsetY", "hue", "sat", "con", "bri"] as const;
const MUL_KEYS = ["scale", "scaleX", "scaleY"] as const;

/**
 * The value that stands for `values` at an outer level: their median; of an
 * even count, the middle one closer to `neutral` (0 for a shift, 1 for a
 * scale). One odd cell does not move its row, and the others stay at 0.
 */
function middle(values: number[], neutral: number): number {
  const v = [...values].sort((a, b) => a - b);
  const a = v[(v.length - 1) >> 1], b = v[v.length >> 1];
  return Math.abs(a - neutral) <= Math.abs(b - neutral) ? a : b;
}

const sameEffect = (a: Mods, b: Mods): boolean =>
  ADD_KEYS.every((k) => a[k] === b[k]) && MUL_KEYS.every((k) => Math.abs(a[k] - b[k]) < 5e-4) &&
  a.flipH === b.flipH && a.mirror === b.mirror;

/**
 * The same sheet, each level holding what its cells share. Each cell keeps
 * what it shows (its effective modifiers): the sheet gets the value of most
 * of its cells (median), each row what its cells share beyond the sheet, and
 * each cell only the rest. Shifts and colours are split by difference,
 * scales by ratio, flips by parity; a mirror moves up only when every cell
 * below has it. Emptied cells count for nothing (and lose their modifiers).
 * If a value would not fit its range, the sheet is returned as it was.
 */
export function rebalanceSheetMods(s: SheetMods, grid: { cols: number; rows: number }): SheetMods {
  const rows: { r: number; cells: { c: number; m: Mods }[] }[] = [];
  for (let r = 0; r < grid.rows; r++) {
    const cells: { c: number; m: Mods }[] = [];
    for (let c = 0; c < grid.cols; c++) {
      const layers = s.layers[cellKey(r, c)];
      if (!layers || layers.length) cells.push({ c, m: effectiveMods(s, r, c) });
    }
    if (cells.length) rows.push({ r, cells });
  }
  const all = rows.flatMap((row) => row.cells.map((x) => x.m));
  if (!all.length) return s;

  const level = (ms: Mods[], outer: Mods): Mods => {
    const m = defaultMods();
    for (const k of ADD_KEYS) m[k] = middle(ms.map((x) => x[k]), 0) - outer[k];
    for (const k of MUL_KEYS) m[k] = middle(ms.map((x) => x[k]), 1) / outer[k];
    // Most flipped: flip here (a tie does not).
    m.flipH = (ms.filter((x) => x.flipH).length * 2 > ms.length) !== outer.flipH;
    const mirrors = new Set(ms.map((x) => x.mirror));
    if (mirrors.size === 1 && !outer.mirror) m.mirror = ms[0].mirror;
    return normalizeMods(m);
  };
  const sheet = level(all, defaultMods());
  const out: SheetMods = { ...s, sheet, rows: {}, cells: {} };
  for (const row of rows) {
    const rm = level(row.cells.map((x) => x.m), sheet);
    if (!isDefaultMods(rm)) out.rows[String(row.r)] = rm;
    const outer = combineMods(sheet, rm);
    for (const { c, m } of row.cells) {
      const cm = defaultMods();
      for (const k of ADD_KEYS) cm[k] = m[k] - outer[k];
      for (const k of MUL_KEYS) cm[k] = m[k] / outer[k];
      cm.flipH = m.flipH !== outer.flipH;
      cm.mirror = m.mirror === outer.mirror ? 0 : m.mirror;
      const n = normalizeMods(cm);
      if (!isDefaultMods(n)) out.cells[cellKey(row.r, c)] = n;
    }
  }
  for (const row of rows) {
    for (const { c, m } of row.cells) if (!sameEffect(effectiveMods(out, row.r, c), m)) return s;
  }
  return out;
}

/** The modifiers of one scope (defaults when it has none). */
export function scopeMods(s: SheetMods | undefined, scope: Scope, row: number, col: number): Mods {
  if (!s) return defaultMods();
  if (scope === "sheet") return s.sheet;
  if (scope === "row") return s.rows[String(row)] ?? defaultMods();
  return s.cells[cellKey(row, col)] ?? defaultMods();
}

/** Sets the modifiers of one scope; defaults remove a row or cell entry. */
export function setScopeMods(s: SheetMods, scope: Scope, row: number, col: number, m: Mods): void {
  if (scope === "sheet") {
    s.sheet = m;
    return;
  }
  const map = scope === "row" ? s.rows : s.cells;
  const key = scope === "row" ? String(row) : cellKey(row, col);
  if (isDefaultMods(m)) delete map[key];
  else map[key] = m;
}

/** No modifier, no tile iso mask and no derived row: the sheet renders as its source. */
export function sheetModsEmpty(s: SheetMods | undefined): boolean {
  return !s ||
    (isDefaultMods(s.sheet) && !Object.keys(s.rows).length && !Object.keys(s.cells).length && !Object.keys(s.layers).length &&
      !Object.values(s.tiles ?? {}).some(tileIsoMasks) && !derivedRows(s, Infinity).length);
}

/** How much of a sheet is modified, for the menu and the inspector. */
export function modCounts(
  s: SheetMods | undefined,
): { sheet: boolean; rows: number; cells: number; moved: number; masks: number; derived: number } {
  return {
    sheet: !!s && !isDefaultMods(s.sheet),
    rows: s ? Object.keys(s.rows).length : 0,
    cells: s ? Object.keys(s.cells).length : 0,
    moved: s ? Object.keys(s.layers).length : 0,
    masks: s ? Object.values(s.tiles ?? {}).filter(tileIsoMasks).length : 0,
    derived: derivedRows(s, Infinity).length,
  };
}
