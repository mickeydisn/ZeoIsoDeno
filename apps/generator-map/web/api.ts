/** fetch() wrappers of the API of configFiles.ts. */
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import type { MapFiles } from "./types.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";

const API = "./api";

export interface ServerState {
  /** Files of each config folder (a missing file is left out). */
  configs: Record<string, Partial<MapFiles>>;
  /** The Asset Manager configs (iso-config/asset-manager). */
  assets: TypeAssetGroupConfig[];
}

/** URL of a sheet of img/asset-opti (src as in the Asset Manager configs). */
export const imageUrl = (src: string): string =>
  `${API}/image?path=${encodeURIComponent(src)}`;

export const fetchState = (): Promise<ServerState> =>
  fetchJson(`${API}/state`, { cache: "no-store" });

/** Saves the files; `create` refuses to replace an existing folder. Returns the files written and which changed. */
export function saveConfig(
  name: string,
  files: MapFiles,
  create = false,
): Promise<{ files: MapFiles; written: string[] }> {
  const url = `${API}/configs/${encodeURIComponent(name)}${
    create ? "?new=1" : ""
  }`;
  return fetchJson(url, {
    ...jsonBody("PUT", { files }),
    headers: { "Content-Type": "application/json", ...configClient.headers },
  });
}

export async function deleteConfig(name: string): Promise<void> {
  await fetchJson(`${API}/configs/${encodeURIComponent(name)}`, {
    method: "DELETE",
    headers: configClient.headers,
  });
}
