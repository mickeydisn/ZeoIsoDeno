/**
 * Switch a map config's flora to the Voxel Environment assets: in its
 * items.json, each key `<label>_<DIR>#<cFilter>` whose label has a `vox_`
 * version becomes `vox_<label>_<DIR>#<cFilter>`. Biomes, flore rules and
 * cFilter stay as they are; the other keys too. Pure: the tool writes the
 * result through the config store (apps/asset-voxel-env/tools/mapSwitch.ts).
 */
import { itemAsset } from "../../config/relations.ts";

export const VOX_PREFIX = "vox_";

export interface ItemsFile {
  version?: number;
  items: { key: string; [k: string]: unknown }[];
  [k: string]: unknown;
}

/** `items` with every key switched to its `vox_` asset when `voxLabels` has one; how many keys changed. */
export function switchItemsToVoxel(items: ItemsFile, voxLabels: ReadonlySet<string>): { items: ItemsFile; switched: number } {
  let switched = 0;
  const out = items.items.map((it) => {
    const label = itemAsset(it.key);
    if (label.startsWith(VOX_PREFIX) || !voxLabels.has(VOX_PREFIX + label)) return it;
    switched++;
    return { ...it, key: VOX_PREFIX + it.key };
  });
  return { items: { ...items, items: out }, switched };
}
