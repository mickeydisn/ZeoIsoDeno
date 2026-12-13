/**
 * Asset Manager model: pure functions over the sheets and the configs being
 * edited (no DOM, tested in tests/model_test.ts).
 *
 * The cut layout (rows, columns, directions) is the game's own
 * (assetOptiConfig.ts), so what is shown here is what the game loads.
 */
import { ASSET_CONF_NAME, ASSET_CONF_VERSION } from "../../../../../IsoConf/Constant.ts";
import { safeFileName } from "../../core/path.ts";
import {
  assetCellSize,
  assetImageCells,
  assetImageRow,
  assetRowSpan,
  type TypeAssetCell,
} from "../../../../../IsoGame/mapIso/asset/assetOptiConfig.ts";
import type {
  ConfEntry,
  SheetFilter,
  SheetInfo,
  SheetItem,
  SheetStatus,
  TypeAssetGroupConfig,
  TypeAssetImageConfig,
} from "./types.ts";

// ---------- entries ----------

const snapshot = (config: TypeAssetGroupConfig): string => JSON.stringify(config);

export function entryFromFile(file: string, config: TypeAssetGroupConfig): ConfEntry {
  return { file, config, saved: snapshot(config) };
}

/** True when the entry differs from its file (or has none yet). */
export const isDirty = (e: ConfEntry): boolean =>
  e.file === null || e.file !== e.config.group || snapshot(e.config) !== e.saved;

export function markSaved(e: ConfEntry): void {
  e.file = e.config.group;
  e.saved = snapshot(e.config);
}

/** Restores the saved config. False for an entry never saved. */
export function revert(e: ConfEntry): boolean {
  if (e.file === null) return false;
  e.config = JSON.parse(e.saved);
  return true;
}

// ---------- names ----------

/** Default label of the asset at `row`: `<group>_007`. */
export const defaultLabel = (group: string, row: number): string =>
  `${group}_${String(row).padStart(3, "0")}`;

/** "items/My Sheet-2.png" -> "My_Sheet-2": a valid config / group name. */
export function nameFromPath(path: string): string {
  const base = path.split("/").pop()!.replace(/\.png$/i, "");
  return base.replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 64) || "group";
}

/** `base`, or `base_2`, `base_3`... not in `taken`. */
export function uniqueName(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  for (let i = 2;; i++) {
    const name = `${base.slice(0, 60)}_${i}`;
    if (!taken.has(name)) return name;
  }
}

/** Why `name` cannot be the group (file) name of `entry`, or null. */
export function groupNameError(name: string, entry: ConfEntry, entries: ConfEntry[]): string | null {
  if (!ASSET_CONF_NAME.test(name)) return "Letters, digits, _ and - only (64 max).";
  if (entries.some((e) => e !== entry && (e.config.group === name || e.file === name))) {
    return `"${name}" is already a group.`;
  }
  return null;
}

/** A new config for a sheet: group from the file name, mgroup from its folder. */
export function newConfig(sheetPath: string, entries: ConfEntry[]): TypeAssetGroupConfig {
  const taken = new Set(entries.flatMap((e) => [e.config.group, e.file ?? ""]));
  const folder = sheetPath.includes("/") ? sheetPath.split("/")[0] : "misc";
  return {
    version: ASSET_CONF_VERSION,
    group: uniqueName(nameFromPath(sheetPath), taken),
    mgroup: folder,
    src: sheetPath,
    imgType: "default",
    imgWidth: 192,
    imgHeight: 224,
    images: [],
  };
}

// ---------- sheet geometry ----------

/** Columns of cells in the sheet. */
export const sheetCols = (sheet: SheetInfo | undefined, c: TypeAssetGroupConfig): number =>
  sheet ? Math.floor(sheet.width / assetCellSize(c).w) : 0;

/** Rows of cells in the sheet. */
export const sheetRows = (sheet: SheetInfo | undefined, c: TypeAssetGroupConfig): number =>
  sheet ? Math.floor(sheet.height / assetCellSize(c).h) : 0;

/** Asset slots of the sheet: rows, or row pairs for perso. */
export const slotCount = (sheet: SheetInfo | undefined, c: TypeAssetGroupConfig): number =>
  Math.floor(sheetRows(sheet, c) / assetRowSpan(c.imgType));

/** First row of every image, in order. */
export const imageRows = (c: TypeAssetGroupConfig): number[] =>
  c.images.map((im, idx) => assetImageRow(c.imgType, im, idx));

/** Index of the image starting at `row`, or -1. */
export const imageAtRow = (c: TypeAssetGroupConfig, row: number): number =>
  imageRows(c).indexOf(row);

/** The cells of the slot starting at `row` (with its image, or as it would be). */
export function slotCells(c: TypeAssetGroupConfig, row: number): TypeAssetCell[] {
  const i = imageAtRow(c, row);
  const image: TypeAssetImageConfig = i >= 0
    ? { ...c.images[i], row }
    : { label: "", row, "8axes": c.imgType === "8axes" };
  return assetImageCells(c.imgType, image, 0);
}

/**
 * The slots to show: every slot of the sheet, plus the rows of images that
 * fall outside it (shown as errors).
 */
export function slotRows(sheet: SheetInfo | undefined, c: TypeAssetGroupConfig): number[] {
  const span = assetRowSpan(c.imgType);
  const rows = new Set<number>();
  for (let s = 0; s < slotCount(sheet, c); s++) rows.add(s * span);
  for (const r of imageRows(c)) rows.add(r);
  return [...rows].sort((a, b) => a - b);
}

/** True when the image at `row` lies (partly) outside the sheet. */
export const rowOutside = (sheet: SheetInfo | undefined, c: TypeAssetGroupConfig, row: number): boolean =>
  row + assetRowSpan(c.imgType) > sheetRows(sheet, c);

// ---------- edits (each returns true when it changed the config) ----------

/** Pins `row` on every image, so removing one does not shift the others. */
function pinRows(c: TypeAssetGroupConfig): void {
  const rows = imageRows(c);
  c.images.forEach((im, i) => (im.row = rows[i]));
}

function sortImages(c: TypeAssetGroupConfig): void {
  c.images.sort((a, b) => (a.row ?? 0) - (b.row ?? 0));
}

/** Adds (with `label`, or the default one) or removes the asset of `row`. */
export function setRowUsed(c: TypeAssetGroupConfig, row: number, used: boolean, label?: string): boolean {
  pinRows(c);
  const i = imageAtRow(c, row);
  if (used === i >= 0) return false;
  if (!used) {
    c.images.splice(i, 1);
    return true;
  }
  const image: TypeAssetImageConfig = { row, label: label?.trim() || defaultLabel(c.group, row) };
  if (c.imgType === "8axes") image["8axes"] = true;
  c.images.push(image);
  sortImages(c);
  return true;
}

/** Sets the label of `row` (empty: the default label). */
export function setRowLabel(c: TypeAssetGroupConfig, row: number, label: string): boolean {
  const i = imageAtRow(c, row);
  if (i < 0) return setRowUsed(c, row, true, label);
  const next = label.trim() || defaultLabel(c.group, row);
  if (c.images[i].label === next) return false;
  c.images[i].label = next;
  return true;
}

export function setRow8Axes(c: TypeAssetGroupConfig, row: number, on: boolean): boolean {
  const i = imageAtRow(c, row);
  if (i < 0 || !!c.images[i]["8axes"] === on) return false;
  if (on) c.images[i]["8axes"] = true;
  else delete c.images[i]["8axes"];
  return true;
}

/** Gives every free slot of the sheet an asset with the default label. */
export function useAllRows(sheet: SheetInfo | undefined, c: TypeAssetGroupConfig): number {
  const span = assetRowSpan(c.imgType);
  let added = 0;
  for (let s = 0; s < slotCount(sheet, c); s++) if (setRowUsed(c, s * span, true)) added++;
  return added;
}

/** Sets every label back to its default. */
export function resetLabels(c: TypeAssetGroupConfig): number {
  pinRows(c);
  let changed = 0;
  for (const im of c.images) {
    const label = defaultLabel(c.group, im.row!);
    if (im.label !== label) {
      im.label = label;
      changed++;
    }
  }
  return changed;
}

/** Changes the layout. 8axes turns on the four extra directions of every image. */
export function setImgType(c: TypeAssetGroupConfig, imgType: string): boolean {
  if ((c.imgType ?? "default") === imgType) return false;
  pinRows(c);
  c.imgType = imgType as TypeAssetGroupConfig["imgType"];
  if (imgType === "8axes") for (const im of c.images) im["8axes"] = true;
  return true;
}

// ---------- usage ----------

/** The list of sheets: every PNG, plus every config src without its PNG. */
export function sheetItems(sheets: SheetInfo[], entries: ConfEntry[]): SheetItem[] {
  const items = new Map<string, SheetItem>();
  for (const sheet of sheets) items.set(sheet.path, { path: sheet.path, sheet, entries: [] });
  for (const e of entries) {
    const path = e.config.src;
    const item = items.get(path) ?? { path, entries: [] };
    item.entries.push(e);
    items.set(path, item);
  }
  return [...items.values()].sort((a, b) => a.path.localeCompare(b.path));
}

export function itemStatus(item: SheetItem): SheetStatus {
  if (!item.sheet) return "missing";
  if (!item.entries.length) return "unused";
  if (!item.entries.some((e) => e.config.images.length)) return "empty";
  // A slot is used if some config has an asset there (inside the sheet).
  const full = item.entries.some((e) => {
    const inside = imageRows(e.config).filter((r) => !rowOutside(item.sheet, e.config, r));
    return new Set(inside).size >= slotCount(item.sheet, e.config);
  });
  return full ? "used" : "partial";
}

/** Assets of the config that lie (partly) below the last row of the sheet. */
export const outsideCount = (sheet: SheetInfo | undefined, c: TypeAssetGroupConfig): number =>
  sheet ? imageRows(c).filter((r) => rowOutside(sheet, c, r)).length : 0;

/** "12/20": assets / slots of the item's first config. */
export function itemCount(item: SheetItem): string {
  const e = item.entries[0];
  if (!e) return "";
  return item.sheet ? `${e.config.images.length}/${slotCount(item.sheet, e.config)}` : `${e.config.images.length}`;
}

/** Labels used more than once over all configs -> the groups using them. */
export function duplicateLabels(entries: ConfEntry[]): Map<string, string[]> {
  const seen = new Map<string, string[]>();
  for (const e of entries) {
    for (const im of e.config.images) {
      const groups = seen.get(im.label) ?? [];
      groups.push(e.config.group);
      seen.set(im.label, groups);
    }
  }
  return new Map([...seen].filter(([, groups]) => groups.length > 1));
}

/** True when the item matches the filter and the search text. */
export function itemMatches(item: SheetItem, filter: SheetFilter, search: string): boolean {
  if (filter === "modified" ? !item.entries.some(isDirty) : filter !== "all" && itemStatus(item) !== filter) {
    return false;
  }
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return item.path.toLowerCase().includes(q) ||
    item.entries.some((e) =>
      e.config.group.toLowerCase().includes(q) ||
      e.config.mgroup.toLowerCase().includes(q) ||
      e.config.images.some((im) => im.label.toLowerCase().includes(q))
    );
}

/**
 * The Row Composer config and group whose export is the sheet `path`
 * (relative to `imageDir`): the config's target is <imageDir>/<folder of the
 * sheet>, and the group's file name is the sheet's name. Null when none.
 */
export function composerSource(
  path: string,
  imageDir: string,
  configs: { name: string; target: string; groups: { name: string }[] }[],
): { config: string; group: string } | null {
  const cut = path.lastIndexOf("/");
  const dir = [imageDir, cut < 0 ? "" : path.slice(0, cut)].filter(Boolean).join("/");
  const file = path.slice(cut + 1);
  for (const config of configs) {
    if (config.target !== dir) continue;
    const group = config.groups.find((g) => safeFileName(g.name, "group") + ".png" === file);
    if (group) return { config: config.name, group: group.name };
  }
  return null;
}
