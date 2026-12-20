/** fetch() wrappers of the API of worldFiles.ts. */
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import type { AssetLabelInfo } from "@iso-engine/asset/assetLabel.ts";
import type { MapFiles, TileDelta, WorldInfo, WorldState } from "./types.ts";

const API = "./api";

export interface ServerState {
  worlds: WorldInfo[];
  /** Files of each iso-config/generator-map folder: the configs a new world can use. */
  configs: Record<string, Partial<MapFiles>>;
}

export const fetchState = (): Promise<ServerState> => fetchJson(`${API}/state`, { cache: "no-store" });

export const fetchWorld = (name: string): Promise<WorldState> =>
  fetchJson(`${API}/worlds/${encodeURIComponent(name)}`, { cache: "no-store" });

/** Saved tiles of [x0, x1) × [y0, y1) (chunks of `cs` tiles). */
export async function fetchDeltas(name: string, x0: number, y0: number, x1: number, y1: number, cs: number): Promise<TileDelta[]> {
  const q = new URLSearchParams({ x0: String(x0), y0: String(y0), x1: String(x1), y1: String(y1), cs: String(cs) });
  const out = await fetchJson<{ deltas: TileDelta[] }>(`${API}/worlds/${encodeURIComponent(name)}/deltas?${q}`, { cache: "no-store" });
  return out.deltas;
}

/** Every label of the Asset Manager (for the Cell panel's asset picker). */
export const fetchAssets = (): Promise<AssetLabelInfo[]> =>
  fetchJson<{ labels: AssetLabelInfo[] }>(`${API}/assets`).then((r) => r.labels);

/** URL of a PNG sheet of img/asset-opti. */
export const imageUrl = (src: string): string => `${API}/image?path=${encodeURIComponent(src)}`;

export const createWorld = (name: string, mapConfig: string, description: string): Promise<WorldState> =>
  fetchJson(`${API}/worlds/${encodeURIComponent(name)}`, jsonBody("PUT", { mapConfig, description }));

export async function deleteWorld(name: string): Promise<void> {
  await fetchJson(`${API}/worlds/${encodeURIComponent(name)}`, { method: "DELETE" });
}
