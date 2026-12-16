/// <reference lib="dom" />
/** Client of the Sheet Editor API (configFiles.ts) and the decoded source sheets. */
import { BitmapCache, fetchJson, jsonBody } from "../../lib/web/http.ts";
import type { DirConfig, ServerState } from "./types.ts";

const API = "/asset-sheet-editor/api";

const sheetPath = (dir: string, file: string) => `${encodeURIComponent(dir)}/${encodeURIComponent(file)}`;

export const fetchState = (): Promise<ServerState> => fetchJson(`${API}/state`);

export const putConfig = (config: DirConfig): Promise<{ saved: string }> =>
  fetchJson(`${API}/configs/${encodeURIComponent(config.dir)}`, jsonBody("PUT", config));

/** Writes <dir>/<name>_fixed.png. */
export const putFixed = (dir: string, file: string, png: Blob): Promise<{ written: string }> =>
  fetchJson(`${API}/fixed/${sheetPath(dir, file)}`, { method: "PUT", body: png, headers: { "Content-Type": "image/png" } });

/** Writes <dir>/<name>.png when it is missing (the source of a sheet read from its _fixed file). */
export const putSource = (dir: string, file: string, png: Blob): Promise<{ written: string }> =>
  fetchJson(`${API}/source/${sheetPath(dir, file)}`, { method: "PUT", body: png, headers: { "Content-Type": "image/png" } });

/** Removes <dir>/<name>_fixed.png (no error when there is none). */
export const deleteFixed = (dir: string, file: string): Promise<{ deleted: string | null }> =>
  fetchJson(`${API}/fixed/${sheetPath(dir, file)}`, { method: "DELETE" });

/** Renames sheet `from` of `dir` (its PNG, its _fixed.png and the configs that name it). */
export const renameSheet = (dir: string, from: string, to: string): Promise<{ to: string; files: string[]; configs: string[] }> =>
  fetchJson(`${API}/rename/${encodeURIComponent(dir)}`, jsonBody("POST", { from, to }));

export const imageUrl = (dir: string, file: string): string =>
  `${API}/image?dir=${encodeURIComponent(dir)}&file=${encodeURIComponent(file)}`;

/** Decoded source sheets, loaded once each (until clear()). */
export class SheetCache {
  private readonly cache = new BitmapCache();
  get = (dir: string, file: string): Promise<ImageBitmap> => this.cache.get(imageUrl(dir, file));
  clear = (): void => this.cache.clear();
}
