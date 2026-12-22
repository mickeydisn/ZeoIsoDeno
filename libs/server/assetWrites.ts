/**
 * The one writer of the asset configs (iso-config/asset-composer and asset-manager). The composer and the Asset
 * Manager are their editors; every other app that makes one (voxel sheets, rigger renders, sheet renames) writes it
 * here too. The config store checks and formats the value, and tells the apps.
 *
 *   await writeAssetConfig("asset-manager", name, config);            // made when missing
 *   await removeAssetConfig("asset-manager", name);
 */
import { configStore } from "./config/index.ts";
import type { ConfigStore } from "./config/store.ts";

export type AssetConfigDomain = "asset-composer" | "asset-manager";

export interface AssetWrite {
  /** True: refused when the config exists. Left out: it is made when missing. */
  create?: boolean;
  /** The revision read: refused when the config changed since. */
  expect?: string;
  by?: string;
}

export async function writeAssetConfig(domain: AssetConfigDomain, name: string, value: unknown, o: AssetWrite = {}, store: ConfigStore = configStore) {
  const create = o.create ?? !(await store.read(domain, name).then(() => true, () => false));
  return await store.write(domain, name, value, { ...o, create });
}

export async function removeAssetConfig(domain: AssetConfigDomain, name: string, o: { expect?: string; by?: string } = {}, store: ConfigStore = configStore) {
  return await store.remove(domain, name, o);
}
