/** fetch() wrappers of the API of configFiles.ts. */
import { fetchJson, jsonBody } from "../../lib/web/http.ts";
import type { MapFiles } from "./types.ts";

const API = "./api";

export interface ServerState {
  /** Files of each config folder (a missing file is left out). */
  configs: Record<string, Partial<MapFiles>>;
}

export const fetchState = (): Promise<ServerState> => fetchJson(`${API}/state`, { cache: "no-store" });

/** Saves the files; `create` refuses to replace an existing folder. Returns the files written and which changed. */
export function saveConfig(name: string, files: MapFiles, create = false): Promise<{ files: MapFiles; written: string[] }> {
  const url = `${API}/configs/${encodeURIComponent(name)}${create ? "?new=1" : ""}`;
  return fetchJson(url, jsonBody("PUT", { files }));
}

export async function deleteConfig(name: string): Promise<void> {
  await fetchJson(`${API}/configs/${encodeURIComponent(name)}`, { method: "DELETE" });
}
