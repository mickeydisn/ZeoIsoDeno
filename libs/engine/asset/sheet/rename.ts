/**
 * Renaming a source sheet of img/asset-gen/<dir>: its name, and the configs
 * that name it. Pure: the server (asset-sheet-editor/configFiles.ts) moves the
 * files and writes the configs.
 *
 * A sheet is named in:
 *  - iso-config/asset-sheet-editor/<dir>.json: the key of `sheets`;
 *  - every config of iso-config/asset-composer/ that reads img/asset-gen/<dir>:
 *    the key of `sheets` and the `file` of each row of `groups`. Group names
 *    are the export names (img/asset-opti/<dir>/<group>.png, read by the
 *    Asset Manager): they are kept.
 */
import { isFixedName } from "../fixedSheet.ts";

const NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,98}\.png$/i;

/** "  box-2 " -> "box-2.png"; a name that already ends in .png is kept. */
export const sheetFileName = (input: string): string => {
  const name = input.trim();
  return /\.png$/i.test(name) ? name : `${name}.png`;
};

/** Why `name` cannot be a sheet's file name, or null. */
export function sheetNameError(name: string): string | null {
  if (!NAME.test(name)) return `${name}: letters, digits, _ . - only, ending in .png`;
  if (isFixedName(name)) return `${name}: the _fixed name is the Sheet Editor's output`;
  return null;
}

/** A copy of `record` with key `from` renamed `to`, in the same place. */
export function renameKey<T>(record: Record<string, T>, from: string, to: string): Record<string, T> {
  const out: Record<string, T> = {};
  for (const [key, value] of Object.entries(record)) out[key === from ? to : key] = value;
  return out;
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** Where a parsed config names sheet `name`. */
export function namesSheet(raw: unknown, name: string): boolean {
  if (!isObject(raw)) return false;
  if (isObject(raw.sheets) && name in raw.sheets) return true;
  const groups = Array.isArray(raw.groups) ? raw.groups : [];
  return groups.some((g) => isObject(g) && Array.isArray(g.rows) && g.rows.some((r) => isObject(r) && r.file === name));
}

/**
 * Renames sheet `from` to `to` in a parsed config (Sheet Editor or Row
 * Composer: `sheets` keys, `groups[].rows[].file`), in place. True if it
 * named `from`.
 */
export function renameSheetIn(raw: unknown, from: string, to: string): boolean {
  if (!namesSheet(raw, from)) return false;
  const conf = raw as Json;
  if (isObject(conf.sheets)) conf.sheets = renameKey(conf.sheets, from, to);
  for (const g of Array.isArray(conf.groups) ? conf.groups : []) {
    for (const r of isObject(g) && Array.isArray(g.rows) ? g.rows : []) if (isObject(r) && r.file === from) r.file = to;
  }
  return true;
}
