/// <reference lib="dom" />
/** Client of the Asset Manager API (configFiles.ts) and the decoded sheets. */
import { BitmapCache, fetchJson, jsonBody } from "../../../libs/web/http.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import type { ServerState, TypeAssetGroupConfig } from "./types.ts";

const API = "/asset-manager/api";

export const fetchState = (): Promise<ServerState> => fetchJson(`${API}/state`);

/** A config of the Row Composer (composer/configFiles.ts ConfigSummary). */
export interface ComposerConfig {
  name: string;
  /** Folder of the source sheets, relative to the repository root. */
  source: string;
  /** Folder of the export, relative to the repository root. */
  target: string;
  /** Layout: the first row's (null: empty group); "anim" exports a folder of animations. */
  groups: { name: string; rows: number; layout: string | null }[];
}

/** The Row Composer configs ([] when the composer is not served here). */
export const fetchComposerConfigs = (): Promise<ComposerConfig[]> =>
  fetchJson<ComposerConfig[]>("/asset-composer/api/configs").catch(() => []);

/** Writes `<config.group>.json`. `create`: fail if the file exists. (Header: the change is known as this page's.) */
export const putConfig = (config: TypeAssetGroupConfig, create: boolean): Promise<unknown> =>
  fetchJson(`${API}/configs/${encodeURIComponent(config.group)}${create ? "?new=1" : ""}`, {
    ...jsonBody("PUT", config),
    headers: { "Content-Type": "application/json", ...configClient.headers },
  });

export const deleteConfig = (name: string): Promise<unknown> =>
  fetchJson(`${API}/configs/${encodeURIComponent(name)}`, { method: "DELETE", headers: configClient.headers });

export const imageUrl = (path: string): string => `${API}/image?path=${encodeURIComponent(path)}`;

/** Decoded sheets, loaded once each (until clear()). */
export class SheetCache {
  private readonly cache = new BitmapCache();
  get = (path: string): Promise<ImageBitmap> => this.cache.get(imageUrl(path));
  clear = (): void => this.cache.clear();
}
