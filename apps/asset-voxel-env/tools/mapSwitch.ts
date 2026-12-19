/**
 * Switches a map config (default: default-max) to the Voxel Environment
 * assets (@iso-engine/asset/voxelEnv/mapSwitch.ts): each item key whose
 * label has a `vox_` asset in the Asset Manager configs takes it. Written
 * through the config store; only items.json changes. Never on `default`.
 *
 *   deno run -A apps/asset-voxel-env/tools/mapSwitch.ts [map]
 */
import { ConfigStore } from "../../../libs/server/config/store.ts";
import { CONFIG_HANDLERS } from "../../../libs/server/config/domains.ts";
import { type ItemsFile, switchItemsToVoxel, VOX_PREFIX } from "../../../libs/engine/asset/voxelEnv/mapSwitch.ts";

const map = Deno.args[0] ?? "default-max";
if (map === "default") throw new Error("the default map is never switched (STORY: rule of gold)");
const root = decodeURIComponent(new URL("../../../", import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, "$1").replace(/\/$/, "");
const store = new ConfigStore(root, CONFIG_HANDLERS);
try {
  const labels = new Set<string>();
  for (const e of (await store.readAll("asset-manager")).entries) {
    const images = (e.value as { images?: { label?: string }[] }).images ?? [];
    for (const im of images) if (im.label?.startsWith(VOX_PREFIX)) labels.add(im.label);
  }
  const entry = await store.read("generator-map", map);
  if (!entry) throw new Error(`no map config "${map}"`);
  const value = entry.value as Record<string, unknown>;
  const { items, switched } = switchItemsToVoxel(value.items as ItemsFile, labels);
  const r = await store.write("generator-map", map, { ...value, items }, { expect: entry.rev });
  console.log(`generator-map/${map}: ${switched} item keys switched to vox_ (${labels.size} vox_ labels known), ${r.changed ? "written" : "unchanged"}`);
} finally {
  store.close();
}
