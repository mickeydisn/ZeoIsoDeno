/// <reference lib="dom" />
/** The graph files on the server (configFiles.ts), read as a BuildingConfig with nothing drawn. */
import { graphConfig } from "@iso-engine/generator/building/assemble/assemble.ts";
import { checkGraph } from "@iso-engine/generator/building/assemble/conf.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { fetchJson, okOrThrow } from "../../../libs/web/http.ts";

const API = "./api/graphs";

export interface GraphInfo {
  name: string;
  /** The buildings that use it. */
  buildings: string[];
}

export const listGraphs = (): Promise<GraphInfo[]> => fetchJson<GraphInfo[]>(API);

export async function readGraph(name: string): Promise<BuildingConfig> {
  const res = await okOrThrow(await fetch(`${API}/${name}`));
  return graphConfig(name, checkGraph(await res.json()).conf);
}
