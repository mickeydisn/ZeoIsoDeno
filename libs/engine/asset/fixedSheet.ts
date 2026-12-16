/**
 * The "_fixed" sheets of img/asset-gen: the Sheet Editor writes
 * <name>_fixed.png next to <name>.png; the Row Composer reads it in place of
 * <name>.png, under the original name. Pure: used by the browser and the server.
 */
import { ASSET_FIXED_SUFFIX } from "../../../../IsoConf/Constant.ts";

const FIXED_PNG = new RegExp(`${ASSET_FIXED_SUFFIX}\\.png$`, "i");

/** "a_fixed.png" -> true. */
export const isFixedName = (name: string): boolean => FIXED_PNG.test(name);

/** "a.png" -> "a_fixed.png". */
export const fixedName = (name: string): string => name.replace(/\.png$/i, "") + ASSET_FIXED_SUFFIX + ".png";

/** "a_fixed.png" -> "a.png"; other names unchanged. */
export const originalName = (name: string): string => name.replace(FIXED_PNG, ".png");

/** A sheet as the Row Composer sees it: its name, and the file to read. */
export interface SourceSheet {
  /** Name in the configs: never the fixed one. */
  name: string;
  /** File to read: the fixed one when it exists. */
  file: string;
  fixed: boolean;
}

/**
 * The PNG names of a folder, one per sheet: "a.png" reads "a_fixed.png" when
 * that file exists. A fixed file with no original is listed under the original name.
 */
export function sourceSheets(names: string[]): SourceSheet[] {
  const all = new Set(names);
  const byName = new Map<string, SourceSheet>();
  for (const file of names) {
    const name = originalName(file);
    if (isFixedName(file)) byName.set(name, { name, file, fixed: true });
    else if (!all.has(fixedName(file))) byName.set(name, { name, file, fixed: false });
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
