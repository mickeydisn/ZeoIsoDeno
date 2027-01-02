/** fetch() wrappers of the API of configFiles.ts. */
import { fetchJson } from "../../../libs/web/http.ts";
import { configApi } from "../../../libs/web/configClient.ts";
import type { ServerState } from "./types.ts";

const API = "./api";

const api = configApi<ServerState>(API);

export const fetchState = api.state;

/** Saves a model or a sheet (`kind`) through the config store; returns the text written. */
export async function saveConfig(kind: "models" | "sheets", name: string, value: unknown, create = false): Promise<string> {
  return (await api.save<{ text: string }>(kind, name, value, create)).text;
}

export async function deleteConfig(kind: "models" | "sheets", name: string): Promise<void> {
  await api.remove(kind, name);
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
