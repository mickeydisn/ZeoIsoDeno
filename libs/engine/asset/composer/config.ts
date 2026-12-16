/**
 * Composer state: defaults, normalization, and the conf-composer.json format.
 * Pure (no DOM): tested by composer/tests.
 */
import { clampNum } from "../../core/num.ts";
import { cleanRel } from "../../core/path.ts";
import { COLS, DEFAULT_OUTPUT, NOT_USED, RANGE } from "./constants.ts";
import { defaultTileIso, type TileIsoConf } from "../tileIso/model.ts";
import type { CellParams, ComposerConfigFile, ComposerState, RowRef, SheetParams } from "./types.ts";
import { isLayout, type Layout, layoutGeometry, layoutOf } from "./layout.ts";

type Loose = Record<string, unknown>;
const asRecord = (raw: unknown): Loose => (raw && typeof raw === "object" ? raw as Loose : {});

export function createState(): ComposerState {
  return {
    folder: "",
    inputPath: "",
    outputPath: DEFAULT_OUTPUT,
    imageScale: 1,
    activeGroup: NOT_USED,
    showTiles: true,
    showForm: true,
    sheets: {},
    groups: [{ name: NOT_USED, rows: [] }],
  };
}

/** Sheet params from a stored (snake_case) or in-memory (camelCase) value. */
export function normalizeSheet(raw: unknown): SheetParams {
  const r = asRecord(raw);
  return {
    scale: clampNum(r.scale, RANGE.sheetScale, 1),
    offsetX: clampNum(r.offset_x ?? r.offsetX, RANGE.sheetOffset, 0),
    offsetY: clampNum(r.offset_y ?? r.offsetY, RANGE.sheetOffset, 0),
    ...(isLayout(r.layout) ? { layout: r.layout } : {}),
  };
}

/** Cell params from a stored (snake_case) or in-memory (camelCase) value. */
export function normalizeCell(raw: unknown): CellParams {
  const r = asRecord(raw);
  return {
    offsetX: clampNum(r.offset_x ?? r.offsetX, RANGE.cellOffset, 0),
    offsetY: clampNum(r.offset_y ?? r.offsetY, RANGE.cellOffset, 0),
    scale: clampNum(r.scale, RANGE.cellScale, 1),
  };
}

/** Exactly `count` (default: COLS) normalized cells from whatever `prev` holds. */
export function normalizeCells(prev: unknown, count: number = COLS): CellParams[] {
  const list = Array.isArray(prev) ? prev : [];
  return Array.from({ length: count }, (_, col) => normalizeCell(list[col]));
}

/** Cells of a row of `file`, by the sheet's layout. */
export const cellCount = (state: ComposerState, file: string): number => layoutGeometry(layoutOf(state, file)).cells.length;

export const blankCells = (): CellParams[] => normalizeCells(null);

export function cellTuned(cell: unknown): boolean {
  const n = normalizeCell(cell);
  return n.offsetX !== 0 || n.offsetY !== 0 || n.scale !== 1;
}

export function sheetTuned(sheet: SheetParams | undefined): boolean {
  return !!sheet && (sheet.scale !== 1 || sheet.offsetX !== 0 || sheet.offsetY !== 0);
}

/** "file#index": the key of a row in maps and DOM data attributes. */
export const rowKey = (file: string, index: number): string => encodeURIComponent(file) + "#" + index;

export function findRow(state: ComposerState, file: string, index: number): RowRef | null {
  for (const group of state.groups) {
    const row = group.rows.find((r) => r.file === file && r.index === index);
    if (row) return row;
  }
  return null;
}

/** The (mutable) cells of a row; repaired to the layout's cell count if needed. */
export function cellsOf(state: ComposerState, file: string, index: number): CellParams[] {
  const count = cellCount(state, file);
  const row = findRow(state, file, index);
  if (!row) return normalizeCells(null, count);
  if (!Array.isArray(row.cells) || row.cells.length !== count) row.cells = normalizeCells(row.cells, count);
  return row.cells;
}

/** Does the row, or its sheet, differ from the defaults? */
export function rowTuned(state: ComposerState, file: string, index: number): boolean {
  return cellsOf(state, file, index).some(cellTuned) || sheetTuned(state.sheets[file]);
}

export const sheetOf = (state: ComposerState, file: string): SheetParams => normalizeSheet(state.sheets[file]);

/**
 * The tile iso a row is shown with when the Sheet Editor sets none for it:
 * a perso box for the perso and anim layouts, else a cube. The Row Composer
 * only shows the tile iso; it is set in the Sheet Editor.
 */
export const layoutTile = (layout: Layout): TileIsoConf => defaultTileIso(layout === "perso" || layout === "anim" ? "perso" : "cube");

/** Puts NOT_USED first (adding it if missing). */
export function pinNotUsed(groups: ComposerState["groups"]): ComposerState["groups"] {
  const pinned = groups.find((g) => g.name === NOT_USED) ?? { name: NOT_USED, rows: [] };
  return [pinned, ...groups.filter((g) => g !== pinned)];
}

export const notUsed = (state: ComposerState) => state.groups[0];

/**
 * The state as conf-composer.json. `liveFiles`: sheets loaded right now; each
 * gets an entry in `sheets`, tuned or not.
 */
export function serialize(state: ComposerState, liveFiles: Iterable<string> = []): ComposerConfigFile {
  const files = new Set(liveFiles);
  for (const name of Object.keys(state.sheets)) files.add(name);
  const sheets: ComposerConfigFile["sheets"] = {};
  for (const file of files) {
    const s = normalizeSheet(state.sheets[file]);
    sheets[file] = { scale: s.scale, offset_x: s.offsetX, offset_y: s.offsetY, ...(s.layout ? { layout: s.layout } : {}) };
  }
  return {
    version: 2,
    ...(state.folder ? { folder: state.folder } : {}),
    input_path: state.inputPath,
    output_path: state.outputPath,
    image_scale: state.imageScale,
    active_group: state.activeGroup,
    show_tiles: state.showTiles,
    show_form: state.showForm,
    sheets,
    groups: state.groups.map((group) => ({
      name: group.name,
      rows: group.rows.map((row) => ({
        file: row.file,
        index: row.index,
        cells: normalizeCells(row.cells, cellCount(state, row.file))
          .map((c) => ({ offset_x: c.offsetX, offset_y: c.offsetY, scale: c.scale })),
      })),
    })),
  };
}

/**
 * A state from a parsed conf-composer.json, or null if it is not an object.
 * Bad groups and rows are dropped; NOT_USED is added and pinned first.
 */
export function parseConfig(parsed: unknown): ComposerState | null {
  if (!parsed || typeof parsed !== "object") return null;
  const raw = parsed as Loose;
  const state = createState();
  state.folder = cleanRel(raw.folder);
  state.inputPath = cleanRel(raw.input_path);
  state.outputPath = cleanRel(raw.output_path) || DEFAULT_OUTPUT;
  const scale = Number(raw.image_scale);
  state.imageScale = scale > 0 ? clampNum(scale, RANGE.imageScale, 1) : 1;
  state.showTiles = raw.show_tiles !== false;
  state.showForm = (raw.show_form ?? raw.show_tiles_up) !== false;

  for (const [file, sheet] of Object.entries(asRecord(raw.sheets))) {
    if (file && sheet && typeof sheet === "object") state.sheets[file] = normalizeSheet(sheet);
  }

  const groups: ComposerState["groups"] = [];
  const seen = new Set<string>();
  for (const g of Array.isArray(raw.groups) ? raw.groups : []) {
    const name = String(asRecord(g).name ?? "").trim();
    if (!name || seen.has(name) || /[\\/]/.test(name)) continue;
    seen.add(name);
    const rows: RowRef[] = [];
    for (const r of Array.isArray(asRecord(g).rows) ? asRecord(g).rows as unknown[] : []) {
      const row = asRecord(r);
      const index = Number(row.index);
      if (typeof row.file !== "string" || !Number.isInteger(index) || index < 0) continue;
      rows.push({ file: row.file, index, cells: normalizeCells(row.cells, cellCount(state, row.file)) });
    }
    groups.push({ name, rows });
  }
  state.groups = pinNotUsed(groups);

  const active = typeof raw.active_group === "string" ? raw.active_group : NOT_USED;
  state.activeGroup = state.groups.some((g) => g.name === active) ? active : NOT_USED;
  return state;
}

/**
 * Matches the groups to the rows found on disk: rows that are gone (or listed
 * twice) are dropped, new rows go to NOT_USED, params of gone sheets are dropped.
 */
export function reconcile(state: ComposerState, scanned: { file: string; index: number }[]): void {
  const live = new Set(scanned.map((r) => rowKey(r.file, r.index)));
  const seen = new Set<string>();
  state.groups = pinNotUsed(state.groups);
  for (const group of state.groups) {
    group.rows = group.rows.filter((row) => {
      const key = rowKey(row.file, row.index);
      if (!live.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  for (const row of scanned) {
    if (!seen.has(rowKey(row.file, row.index))) {
      notUsed(state).rows.push({ file: row.file, index: row.index, cells: normalizeCells(null, cellCount(state, row.file)) });
    }
  }
  if (!state.groups.some((g) => g.name === state.activeGroup)) state.activeGroup = NOT_USED;
  const liveFiles = new Set(scanned.map((r) => r.file));
  for (const file of Object.keys(state.sheets)) {
    if (!liveFiles.has(file)) delete state.sheets[file];
  }
}

/**
 * The config without its view settings (zoom, shown group, guides): two
 * states with the same key export the same PNGs and save the same content.
 */
export function contentKey(state: ComposerState, liveFiles: Iterable<string> = []): string {
  const {
    image_scale: _scale,
    active_group: _active,
    show_tiles: _tiles,
    show_form: _form,
    ...content
  } = serialize(state, liveFiles);
  return JSON.stringify(content);
}
