/** fetch() wrappers of the API of configFiles.ts. */
import { fetchJson, jsonBody } from "../../../libs/web/http.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import type { ServerState } from "./types.ts";

const API = "./api";

export const fetchState = (): Promise<ServerState> => fetchJson(`${API}/state`, { cache: "no-store" });

/** Saves a model or a sheet (`kind`) through the config store; returns the text written. */
export async function saveConfig(kind: "models" | "sheets", name: string, value: unknown, create = false): Promise<string> {
  const url = `${API}/${kind}/${encodeURIComponent(name)}${create ? "?new=1" : ""}`;
  return (await fetchJson<{ text: string }>(url, configClient.sign(jsonBody("PUT", value)))).text;
}

export async function deleteConfig(kind: "models" | "sheets", name: string): Promise<void> {
  await fetchJson(`${API}/${kind}/${encodeURIComponent(name)}`, configClient.sign({ method: "DELETE" }));
}

/** Makes the configs the game reads follow the saved sheets. */
export async function exportSheets(): Promise<void> {
  await fetchJson(`${API}/exports`, { method: "POST" });
}

/** URL of a PNG of img/asset-opti. */
/** What the last export left on disk: the Asset Manager config of a group (text) and its sheet (PNG bytes). */
export async function readExport(group: string, src: string): Promise<{ config: string | null; png: Uint8Array | null }> {
  const get = (url: string) => fetch(url, { cache: "no-store" });
  const [c, p] = await Promise.all([get(`${API}/export-config/${encodeURIComponent(group)}`), get(imageUrl(src))]);
  if (!c.ok && c.status !== 404) throw new Error(`cannot read the Asset Manager config (${c.status})`);
  return { config: c.ok ? await c.text() : null, png: p.ok ? new Uint8Array(await p.arrayBuffer()) : null };
}

export const imageUrl = (path: string): string => `${API}/image?path=${encodeURIComponent(path)}`;
