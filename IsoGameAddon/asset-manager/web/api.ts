/// <reference lib="dom" />
/** Client of the Asset Manager API (configFiles.ts) and the decoded sheets. */
import type { ServerState, TypeAssetGroupConfig } from "./types.ts";

const API = "/asset-manager/api";

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? `${method} ${url}: ${response.status}`);
  return data as T;
}

export const fetchState = (): Promise<ServerState> => call("GET", `${API}/state`);

/** A config of the Row Composer (composer/configFiles.ts ConfigSummary). */
export interface ComposerConfig {
  name: string;
  /** Folder of the source sheets, relative to the repository root. */
  source: string;
  /** Folder of the export, relative to the repository root. */
  target: string;
  groups: { name: string; rows: number }[];
}

/** The Row Composer configs ([] when the composer is not served here). */
export const fetchComposerConfigs = (): Promise<ComposerConfig[]> =>
  call<ComposerConfig[]>("GET", "/asset-composer/api/configs").catch(() => []);

/** Writes `<config.group>.json`. `create`: fail if the file exists. */
export const putConfig = (config: TypeAssetGroupConfig, create: boolean): Promise<unknown> =>
  call("PUT", `${API}/configs/${encodeURIComponent(config.group)}${create ? "?new=1" : ""}`, config);

export const deleteConfig = (name: string): Promise<unknown> =>
  call("DELETE", `${API}/configs/${encodeURIComponent(name)}`);

export const imageUrl = (path: string): string => `${API}/image?path=${encodeURIComponent(path)}`;

/** Decoded sheets, loaded once each (until clear()). */
export class SheetCache {
  private readonly bitmaps = new Map<string, Promise<ImageBitmap>>();

  get(path: string): Promise<ImageBitmap> {
    let bitmap = this.bitmaps.get(path);
    if (!bitmap) {
      bitmap = fetch(imageUrl(path)).then(async (r) => {
        if (!r.ok) throw new Error(`${path}: ${r.status}`);
        return createImageBitmap(await r.blob());
      });
      this.bitmaps.set(path, bitmap);
    }
    return bitmap;
  }

  clear(): void {
    for (const bitmap of this.bitmaps.values()) void bitmap.then((b) => b.close(), () => {});
    this.bitmaps.clear();
  }
}
