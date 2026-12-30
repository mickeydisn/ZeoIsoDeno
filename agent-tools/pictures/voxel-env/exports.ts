/**
 * Writes the configs that carry the Voxel Environment's sheets to the game,
 * made from the sheets (@iso-engine/asset/voxelEnv/exports.ts):
 *   iso-config/asset-composer/voxel-env.json   (one group per sheet, every row)
 *   iso-config/asset-manager/<Sheet>.json      (mgroup 4xEnvItems, the vox_* labels)
 * Run it after adding, removing or moving rows of a sheet. It writes through
 * the config store (checked and formatted there), only what changed, and
 * keeps the composer's view settings (zoom, active group, guides).
 *
 *   deno run -A agent-tools/pictures/voxel-env/exports.ts
 *
 * A running server sees the change (its watcher) and exports again.
 */
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/registry.ts";
import { writeExports } from "../../../apps/asset-voxel-env/exportConfigs.ts";

const root = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");
const store = new ConfigStore(root, CONFIG_HANDLERS);
try {
  for (const line of await writeExports(store)) console.log(line);
} finally {
  store.close();
}
