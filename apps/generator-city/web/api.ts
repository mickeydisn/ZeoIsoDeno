/** fetch() wrappers of the API of configFiles.ts. */
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import type { MapFiles } from "@iso-engine/generator/map/types.ts";

const API = "./api";

export interface BuildingType {
  id: string;
  name: string;
}

export interface ServerState {
  configs: Record<string, string>;
  buildingTypes: BuildingType[];
  /** Map configs for the preview map (iso-config/generator-map/<name>/<file>.json). */
  maps: Record<string, Partial<MapFiles>>;
}

export const fetchState = (): Promise<ServerState> =>
  fetchJson(`${API}/state`, { cache: "no-store" });

/** Saves `text`; `create` refuses to replace an existing file. Returns the text written. */
export async function saveConfig(
  name: string,
  text: string,
  create = false,
): Promise<string> {
  const url = `${API}/configs/${encodeURIComponent(name)}${
    create ? "?new=1" : ""
  }`;
  return (await fetchJson<{ text: string }>(
    url,
    configClient.sign(jsonBody("PUT", text)),
  )).text;
}

export async function deleteConfig(name: string): Promise<void> {
  await fetchJson(
    `${API}/configs/${encodeURIComponent(name)}`,
    configClient.sign({ method: "DELETE" }),
  );
}
