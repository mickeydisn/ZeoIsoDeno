/// <reference lib="dom" />
/** Client of the Building Asset Editor API (configFiles.ts). Writes are signed (configClient). */
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import type { AssetLabelInfo, BuildingConfig, LoadedBuilding, ServerState } from "./types.ts";

const API = "/generator-building-asset/api";

export const fetchState = (): Promise<ServerState> => fetchJson(`${API}/state`);

export const fetchBuilding = (name: string): Promise<LoadedBuilding> =>
  fetchJson(`${API}/configs/${encodeURIComponent(name)}`);

/** Writes the drawing of the tiles of `value` (the server keeps the layout). `rev`: the one read (409 if it changed). */
export const saveBuilding = (name: string, value: BuildingConfig, rev: string): Promise<LoadedBuilding & { saved: string; changed: boolean }> =>
  fetchJson(`${API}/configs/${encodeURIComponent(name)}`, configClient.sign({
    ...jsonBody("PUT", value),
    headers: { "Content-Type": "application/json", "If-Match": `"${rev}"` },
  }));

export const duplicateBuilding = (name: string, to: string): Promise<{ created: string; rev: string }> =>
  fetchJson(`${API}/configs/${encodeURIComponent(name)}/duplicate`, configClient.sign(jsonBody("POST", { to })));

export const fetchAssets = (): Promise<AssetLabelInfo[]> =>
  fetchJson<{ labels: AssetLabelInfo[] }>(`${API}/assets`).then((r) => r.labels);

/** URL of a PNG of img/asset-opti. */
export const imageUrl = (src: string): string => `${API}/image?path=${encodeURIComponent(src)}`;
