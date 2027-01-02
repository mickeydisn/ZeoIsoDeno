/// <reference lib="dom" />
/** Client of the Sheet Editor API (configFiles.ts) and the decoded source sheets. */
import { BitmapCache, fetchJson, jsonBody } from "../../../libs/web/http.ts";
import { configApi, configClient } from "../../../libs/web/configClient.ts";
import type { DirConfig, ServerState } from "./types.ts";

const API = "/asset-sheet-editor/api";
const api = configApi<ServerState>(API, {});

export const fetchState = api.state;

/**
 * Saves the config of a folder. The server's config pipeline then renders
 * (or removes) the _fixed files and rebuilds what reads them: its "build"
 * events tell how it went.
 */
export const putConfig = (config: DirConfig): Promise<{ saved: string; changed: boolean }> =>
  api.save("configs", config.dir, config);

/** Renames sheet `from` of `dir` (its PNG, its _fixed.png and the configs that name it). */
export const renameSheet = (dir: string, from: string, to: string): Promise<{ to: string; files: string[]; configs: string[] }> =>
  fetchJson(`${API}/rename/${encodeURIComponent(dir)}`, { ...jsonBody("POST", { from, to }), headers: { "Content-Type": "application/json", ...configClient.headers } });

export const imageUrl = (dir: string, file: string): string =>
  `${API}/image?dir=${encodeURIComponent(dir)}&file=${encodeURIComponent(file)}`;

/** Decoded source sheets, loaded once each (until clear()). */
export class SheetCache {
  private readonly cache = new BitmapCache();
  get = (dir: string, file: string): Promise<ImageBitmap> => this.cache.get(imageUrl(dir, file));
  clear = (): void => this.cache.clear();
}
