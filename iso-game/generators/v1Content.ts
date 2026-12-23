/** The sheets and buildings of version 1 (GameOptions.content): libs/server/asset/assetConfigFiles.ts serves them. */
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";

export const V1_ASSETS_URL = "/api/v1/asset-config";
export const V1_BUILDINGS_URL = "/api/v1/buildings";

export async function fetchV1Assets(baseUrl: string): Promise<TypeAssetGroupConfig[]> {
  const response = await fetch(`${baseUrl}${V1_ASSETS_URL}`);
  if (!response.ok) throw new Error(`Failed to load ${V1_ASSETS_URL} (status: ${response.status})`);
  return await response.json();
}
