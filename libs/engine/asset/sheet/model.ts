/**
 * Sheet Editor model: modifiers, how the sheet / row / cell levels combine,
 * the sheet grid, and the iso-config/asset-sheet-editor/<dir>.json format.
 * Pure (no DOM): used by the browser, the server (configFiles.ts) and the tests.
 */
import { ASSET_CELL_H, ASSET_CELL_W, SHEET_EDITOR_CONF_VERSION } from "../../../../iso-config/Constant.ts";
import { clampNum, type NumRange } from "../../core/num.ts";
import type { CellPos, DirConfig, Layer, Mirror, Mods, Scope, SheetMods } from "./types.ts";
import { defaultTileIso, normalizeTileIso, sameTileIso, type TileIsoConf, tileIsoMasks, tileIsoToFile } from "../tileIso/model.ts";
import { SHEET_COL_DIRS } from "../tileIso/tileIsoConfig.ts";
import { canDerive, DERIVE_KINDS, type DeriveKind, type DerivedRow, deriveKindsOf, derivedTileIso, isDeriveKind } from "../tileIso/derive.ts";

export const CELL_W = ASSET_CELL_W;
export const CELL_H = ASSET_CELL_H;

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

type Loose = Record<string, unknown>;
const asRecord = (raw: unknown): Loose => (raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Loose : {});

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

export const cellKey = (row: number, col: number): string => `${row}:${col}`;

export const emptySheetMods = (): SheetMods => ({ sheet: defaultMods(), rows: {}, cells: {}, layers: {}, tiles: {}, derive: {} });

// ---------- tile iso (by row) ----------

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

// ---------- derived rows (tileIso/derive.ts) ----------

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

// ---------- rebalance (on save) ----------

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

// ---------- cell content (Shift+drag) ----------

/** "row:col" to [row, col]. */
export const parseKey = (key: string): [number, number] => {
  const [r, c] = key.split(":").map(Number);
  return [r, c];
};

/** What cell (row, col) shows, bottom to top: its own source cell unless it was moved. */
export function cellLayers(s: SheetMods | undefined, row: number, col: number): Layer[] {
  const key = cellKey(row, col);
  return s?.layers[key] ?? [{ from: key, mods: defaultMods() }];
}

/** The cell shows its own source cell, as it is. */
const isOwn = (layers: Layer[], key: string): boolean =>
  layers.length === 1 && layers[0].from === key && isDefaultMods(layers[0].mods);

function setLayers(s: SheetMods, key: string, layers: Layer[]): void {
  if (isOwn(layers, key)) delete s.layers[key];
  else s.layers[key] = layers.map((l) => ({ from: l.from, mods: { ...l.mods } }));
}

function setCellMods(s: SheetMods, key: string, m: Mods | undefined): void {
  if (!m || isDefaultMods(m)) delete s.cells[key];
  else s.cells[key] = { ...m };
}

/** Cell `dst` gets the content and the cell modifiers of `src` (src unchanged). */
export function copyCell(s: SheetMods, src: CellPos, dst: CellPos): void {
  const sk = cellKey(src.row, src.col), dk = cellKey(dst.row, dst.col);
  if (sk === dk) return;
  setLayers(s, dk, cellLayers(s, src.row, src.col));
  setCellMods(s, dk, s.cells[sk]);
}

/** Cells `a` and `b` trade their content and cell modifiers. */
export function swapCells(s: SheetMods, a: CellPos, b: CellPos): void {
  const ak = cellKey(a.row, a.col), bk = cellKey(b.row, b.col);
  if (ak === bk) return;
  const la = cellLayers(s, a.row, a.col), lb = cellLayers(s, b.row, b.col);
  const ma = s.cells[ak], mb = s.cells[bk];
  setLayers(s, ak, lb);
  setLayers(s, bk, la);
  setCellMods(s, ak, mb);
  setCellMods(s, bk, ma);
}

/**
 * `src` is drawn over `dst`: dst keeps its content and gets the layers of src
 * on top. The cell modifiers of both go into their layers, so each part looks
 * as before; dst's cell modifiers are then reset (src unchanged). Row and
 * sheet modifiers stay those of dst's place.
 */
export function mergeCell(s: SheetMods, src: CellPos, dst: CellPos): void {
  const sk = cellKey(src.row, src.col), dk = cellKey(dst.row, dst.col);
  if (sk === dk) return;
  const bake = (layers: Layer[], cell: Mods | undefined) =>
    layers.map((l) => ({ from: l.from, mods: cell ? combineMods(cell, l.mods) : l.mods }));
  const layers = [...bake(cellLayers(s, dst.row, dst.col), s.cells[dk]), ...bake(cellLayers(s, src.row, src.col), s.cells[sk])];
  setLayers(s, dk, layers);
  delete s.cells[dk];
}

/** The cell shows nothing (its cell modifiers are dropped). */
export function emptyCell(s: SheetMods, pos: CellPos): void {
  const k = cellKey(pos.row, pos.col);
  s.layers[k] = [];
  delete s.cells[k];
}

/** The cell shows its own source cell again (its cell modifiers are kept). */
export function restoreCell(s: SheetMods, pos: CellPos): void {
  delete s.layers[cellKey(pos.row, pos.col)];
}

/** Columns and rows of a sheet: every pixel is in a cell (partial cells at the right and bottom). */
export function sheetGrid(width: number, height: number): { cols: number; rows: number } {
  return { cols: Math.max(1, Math.ceil(width / CELL_W)), rows: Math.max(1, Math.ceil(height / CELL_H)) };
}

/** Cells of the grid a scope covers. */
export function scopeCells(scope: Scope, row: number, col: number, grid: { cols: number; rows: number }): [number, number][] {
  if (scope === "cell") return [[row, col]];
  const rows = scope === "row" ? [row] : Array.from({ length: grid.rows }, (_, r) => r);
  return rows.flatMap((r) => Array.from({ length: grid.cols }, (_, c) => [r, c] as [number, number]));
}

// ---------- file format ----------

/** Modifiers on disk: only the keys that differ from the defaults, in a fixed order. */
export function modsToFile(m: Mods): Record<string, number | boolean | string> {
  const d = defaultMods();
  const out: Record<string, number | boolean | string> = {};
  if (m.offsetX !== d.offsetX) out.offset_x = m.offsetX;
  if (m.offsetY !== d.offsetY) out.offset_y = m.offsetY;
  if (m.scale !== d.scale) out.scale = m.scale;
  if (m.scaleX !== d.scaleX) out.scale_x = m.scaleX;
  if (m.scaleY !== d.scaleY) out.scale_y = m.scaleY;
  if (m.flipH) out.flip_h = true;
  if (m.mirror) out.mirror = m.mirror === 1 ? "left" : "right";
  if (m.hue) out.hue = m.hue;
  if (m.sat) out.sat = m.sat;
  if (m.con) out.con = m.con;
  if (m.bri) out.bri = m.bri;
  return out;
}

const ROW_KEY = /^\d{1,4}$/;
const CELL_KEY = /^\d{1,4}:\d{1,2}$/;
const PNG_NAME = /^[^/\\]+\.png$/i;
const FIXED_NAME = /_fixed\.png$/i;

const byNumber = (a: string, b: string) => {
  const [a0, a1 = 0] = a.split(":").map(Number), [b0, b1 = 0] = b.split(":").map(Number);
  return a0 - b0 || a1 - b1;
};

/** Normalized modifiers of a sheet; default rows and cells and bad keys dropped. */
export function normalizeSheetMods(raw: unknown): SheetMods {
  const r = asRecord(raw);
  const pick = (map: unknown, key: RegExp) => {
    const out: Record<string, Mods> = {};
    for (const [k, v] of Object.entries(asRecord(map)).sort(([a], [b]) => byNumber(a, b))) {
      const m = normalizeMods(v);
      if (key.test(k) && !isDefaultMods(m)) out[k] = m;
    }
    return out;
  };
  const layers: Record<string, Layer[]> = {};
  for (const [k, v] of Object.entries(asRecord(r.layers)).sort(([a], [b]) => byNumber(a, b))) {
    if (!CELL_KEY.test(k) || !Array.isArray(v)) continue;
    const list = v.map(asRecord).filter((l) => typeof l.from === "string" && CELL_KEY.test(l.from))
      .map((l) => ({ from: l.from as string, mods: normalizeMods(l.mods ?? l) }));
    if (!isOwn(list, k)) layers[k] = list;
  }
  const tiles: Record<string, TileIsoConf> = {};
  for (const [k, v] of Object.entries(asRecord(r.tiles)).sort(([a], [b]) => byNumber(a, b))) {
    const t = normalizeTileIso(v);
    if (ROW_KEY.test(k) && !sameTileIso(t, defaultTileIso())) tiles[k] = t;
  }
  // Derived rows: only the kinds of the row's form (a slope's, a wall's).
  const derive: Record<string, DeriveKind[]> = {};
  for (const [k, v] of Object.entries(asRecord(r.derive)).sort(([a], [b]) => byNumber(a, b))) {
    const own = tiles[k] ? deriveKindsOf(tiles[k].form) : [];
    const kinds = DERIVE_KINDS.map(([d]) => d).filter((d) => Array.isArray(v) && v.includes(d) && own.includes(d));
    if (ROW_KEY.test(k) && kinds.length) derive[k] = kinds;
  }
  return { sheet: normalizeMods(r.sheet), rows: pick(r.rows, ROW_KEY), cells: pick(r.cells, CELL_KEY), layers, tiles, derive };
}

/**
 * A config from its file (or null): normalized. Every source sheet of the
 * folder has an entry, modified or not (syncSheets); _fixed names are dropped.
 */
export function parseConfig(raw: unknown, dir: string): DirConfig {
  const r = asRecord(raw);
  const sheets: Record<string, SheetMods> = {};
  for (const [name, value] of Object.entries(asRecord(r.sheets)).sort(([a], [b]) => a.localeCompare(b))) {
    if (PNG_NAME.test(name) && !FIXED_NAME.test(name)) sheets[name] = normalizeSheetMods(value);
  }
  return { version: SHEET_EDITOR_CONF_VERSION, dir, sheets };
}

/** Problems that keep a config from being saved ([] when it is fine). */
export function validateConfig(dir: string, raw: unknown): string[] {
  const r = asRecord(raw);
  const errors: string[] = [];
  if (r.dir !== dir) errors.push(`"dir" must be "${dir}"`);
  if (r.sheets !== undefined && (typeof r.sheets !== "object" || Array.isArray(r.sheets))) {
    errors.push(`"sheets" must be an object`);
  }
  for (const [name, value] of Object.entries(asRecord(r.sheets))) {
    if (!PNG_NAME.test(name)) errors.push(`${name}: not a PNG name`);
    else if (FIXED_NAME.test(name)) errors.push(`${name}: a _fixed sheet is an output, not a source`);
    const s = asRecord(value);
    for (const k of Object.keys(asRecord(s.rows))) if (!ROW_KEY.test(k)) errors.push(`${name}: bad row "${k}"`);
    for (const k of Object.keys(asRecord(s.cells))) if (!CELL_KEY.test(k)) errors.push(`${name}: bad cell "${k}"`);
    for (const [k, v] of Object.entries(asRecord(s.layers))) {
      if (!CELL_KEY.test(k)) errors.push(`${name}: bad layer cell "${k}"`);
      else if (!Array.isArray(v)) errors.push(`${name}: layers of "${k}" must be a list`);
      else if (v.some((l) => !CELL_KEY.test(String(asRecord(l).from)))) errors.push(`${name}: a layer of "${k}" has a bad "from"`);
    }
    for (const k of Object.keys(asRecord(s.tiles))) if (!ROW_KEY.test(k)) errors.push(`${name}: bad tile row "${k}"`);
    for (const [k, v] of Object.entries(asRecord(s.derive))) {
      if (!ROW_KEY.test(k)) errors.push(`${name}: bad derive row "${k}"`);
      else if (!Array.isArray(v) || !v.every(isDeriveKind)) errors.push(`${name}: derive of "${k}" must be a list of ${DERIVE_KINDS.map(([d]) => d).join(", ")}`);
    }
  }
  return errors;
}

const inline = (m: Mods): string => {
  const entries = Object.entries(modsToFile(m));
  return entries.length ? `{ ${entries.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }` : "{}";
};

/** A layer on one line: { "from": "r:c", then its modifiers }. */
const inlineLayer = (l: Layer): string => {
  const entries: [string, unknown][] = [["from", l.from], ...Object.entries(modsToFile(l.mods))];
  return `{ ${entries.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }`;
};

function formatLayers(map: Record<string, Layer[]>, pad: string): string {
  const keys = Object.keys(map).sort(byNumber);
  return `{\n${keys.map((k) => `${pad}  ${JSON.stringify(k)}: [${map[k].map(inlineLayer).join(", ")}]`).join(",\n")}\n${pad}}`;
}

function formatTiles(map: Record<string, TileIsoConf>, pad: string): string {
  const keys = Object.keys(map).sort(byNumber);
  const line = (t: TileIsoConf) => `{ ${Object.entries(tileIsoToFile(t)).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(", ")} }`;
  return `{\n${keys.map((k) => `${pad}  ${JSON.stringify(k)}: ${line(map[k])}`).join(",\n")}\n${pad}}`;
}

function formatDerive(map: Record<string, DeriveKind[]>, pad: string): string {
  const keys = Object.keys(map).sort(byNumber);
  return `{\n${keys.map((k) => `${pad}  ${JSON.stringify(k)}: ${JSON.stringify(map[k]).replaceAll(",", ", ")}`).join(",\n")}\n${pad}}`;
}

function formatMap(map: Record<string, Mods>, pad: string): string {
  const keys = Object.keys(map).sort(byNumber);
  if (!keys.length) return "{}";
  return `{\n${keys.map((k) => `${pad}  ${JSON.stringify(k)}: ${inline(map[k])}`).join(",\n")}\n${pad}}`;
}

/**
 * The config as written on disk: fixed key order, one modifier per line,
 * sheets by name, rows and cells by number. Formatting an unchanged config
 * gives the same bytes.
 */
export function formatConfig(config: DirConfig): string {
  const c = parseConfig(config, config.dir);
  const sheets = Object.entries(c.sheets).map(([name, s]) => {
    const extra = [
      ...(Object.keys(s.layers).length ? [`      "layers": ${formatLayers(s.layers, "      ")}`] : []),
      ...(Object.keys(s.tiles).length ? [`      "tiles": ${formatTiles(s.tiles, "      ")}`] : []),
      ...(Object.keys(s.derive).length ? [`      "derive": ${formatDerive(s.derive, "      ")}`] : []),
    ];
    return [
      `    ${JSON.stringify(name)}: {`,
      `      "sheet": ${inline(s.sheet)},`,
      `      "rows": ${formatMap(s.rows, "      ")},`,
      `      "cells": ${formatMap(s.cells, "      ")}` + (extra.length ? "," : ""),
      extra.join(",\n"),
      `    }`,
    ].filter((l) => l !== "").join("\n");
  });
  return [
    "{",
    `  "version": ${c.version},`,
    `  "dir": ${JSON.stringify(c.dir)},`,
    sheets.length ? `  "sheets": {\n${sheets.join(",\n")}\n  }` : `  "sheets": {}`,
    "}",
    "",
  ].join("\n");
}

/**
 * Adds an empty entry to `config` for each of `files` it does not have yet.
 * Returns the names added, and the names of the config with no file (kept:
 * their modifiers are not lost when a PNG is moved away for a while).
 */
export function syncSheets(config: DirConfig, files: string[]): { added: string[]; missing: string[] } {
  const added = files.filter((f) => !config.sheets[f]);
  for (const f of added) config.sheets[f] = emptySheetMods();
  const names = new Set(files);
  const missing = Object.keys(config.sheets).filter((n) => !names.has(n));
  config.sheets = Object.fromEntries(Object.entries(config.sheets).sort(([a], [b]) => a.localeCompare(b)));
  return { added, missing };
}

/** What a sheet's modifiers are, as compared to know whether it changed. */
export const sheetSignature = (s: SheetMods | undefined): string =>
  sheetModsEmpty(s) && !Object.keys(s?.tiles ?? {}).length
    ? ""
    : formatConfig({ version: SHEET_EDITOR_CONF_VERSION, dir: "", sheets: { "a.png": s! } });
