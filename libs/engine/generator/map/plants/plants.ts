/**
 * What the items of a map config are: the Voxel Environment row and model behind each one. The same
 * list as the 3D plants (an item with no model, or switched off, is nothing for the rules). Pure.
 */
import { checkModel, checkSheet } from "../../../asset/voxelEnv/conf.ts";
import { itemAsset } from "../../../asset/assetLabel.ts";
import type { MapConf } from "../types.ts";

/** The models and sheets of the Voxel Environment, as their files' texts. */
export interface PlantFiles {
  models: Record<string, string>;
  sheets: Record<string, string>;
}

export interface PlantKind {
  /** The sheet of the label ("VoxTree", "VoxRock"...). */
  sheet: string;
  label: string;
  /** It grows on the sheet of the trees (the small ones and the bushes too: see `hasTrunk`). */
  tree: boolean;
}

/** Labels that cover their whole tile: the ores (sheet VoxRock). */
export const isOre = (label: string): boolean => label.startsWith("vox_ore_");
/** A tree with a trunk one cannot walk through. */
export const hasTrunk = (p: { tree: boolean; label: string }): boolean => p.tree && !/bush|fern|reed/.test(p.label);
export const trunkRadius = (label: string): number => /small/i.test(label) ? 0.1 : 0.16;

/** The kind of each item of the map config, by item number (null: nothing). */
export function plantKinds(conf: MapConf, files: PlantFiles): (PlantKind | null)[] {
  const models = new Set<string>(), rows = new Map<string, { sheet: string; model: string; off?: boolean }>();
  for (const [name, text] of Object.entries(files.models)) {
    if (!checkModel(JSON.parse(text)).problems.length) models.add(name);
  }
  for (const [sheet, text] of Object.entries(files.sheets)) {
    for (const row of checkSheet(JSON.parse(text)).conf.rows) rows.set(row.label, { ...row, sheet });
  }
  return conf.items.items.map((it) => {
    const label = itemAsset(it.key), row = rows.get(label);
    return row && !row.off && models.has(row.model) ? { sheet: row.sheet, label, tree: row.sheet === "VoxTree" } : null;
  });
}
