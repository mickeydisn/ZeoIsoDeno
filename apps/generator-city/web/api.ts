/** fetch() wrappers of the API of configFiles.ts. */
import { configApi } from "../../../libs/web/configClient.ts";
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

const api = configApi<ServerState>(API);

export const fetchState = api.state;

/** Saves `text`; `create` refuses to replace an existing file. Returns the text written. */
export async function saveConfig(name: string, text: string, create = false): Promise<string> {
  return (await api.save<{ text: string }>("configs", name, text, create)).text;
}

export async function deleteConfig(name: string): Promise<void> {
  await api.remove("configs", name);
}
