/// <reference lib="dom" />
/** The graph files on the server (configFiles.ts). The editor works on a BuildingConfig with nothing drawn. */
import { graphConfig } from "@iso-engine/generator/building/assemble/assemble.ts";
import { checkGraph, graphOf } from "@iso-engine/generator/building/assemble/conf.ts";
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import { fetchJson, jsonBody, okOrThrow } from "../../../libs/web/http.ts";

const API = "./api/graphs";

export interface GraphInfo {
  name: string;
  /** The buildings that use it. */
  buildings: string[];
}

export const listGraphs = (): Promise<GraphInfo[]> => fetchJson<GraphInfo[]>(API);

export async function readGraph(name: string): Promise<{ cfg: BuildingConfig; rev: string }> {
  const res = await okOrThrow(await fetch(`${API}/${name}`));
  return { cfg: graphConfig(name, checkGraph(await res.json()).conf), rev: res.headers.get("ETag")?.replace(/^W\/|"/g, "") ?? "" };
}

/** Saves the graph of `cfg`; `rev`: the one it was read at (none: a new file). Returns its new rev. */
export async function saveGraph(name: string, cfg: BuildingConfig, rev?: string): Promise<string> {
  const init = jsonBody("PUT", graphOf(cfg));
  if (rev) init.headers = { ...init.headers as Record<string, string>, "If-Match": `"${rev}"` };
  return (await fetchJson<{ rev: string }>(`${API}/${name}${rev === undefined ? "?new=1" : ""}`, configClient.sign(init))).rev;
}

export const deleteGraph = (name: string): Promise<unknown> => fetchJson(`${API}/${name}`, configClient.sign({ method: "DELETE" }));
