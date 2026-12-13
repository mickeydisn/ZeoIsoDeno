/// <reference lib="dom" />
/** Client of the Sheet Editor API (configFiles.ts) and the decoded source sheets. */
import type { DirConfig, ServerState } from "./types.ts";

const API = "/asset-sheet-editor/api";

async function call<T>(method: string, url: string, body?: BodyInit, type?: string): Promise<T> {
  const response = await fetch(url, { method, body, headers: type ? { "Content-Type": type } : undefined });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? `${method} ${url}: ${response.status}`);
  return data as T;
}

const sheetPath = (dir: string, file: string) => `${encodeURIComponent(dir)}/${encodeURIComponent(file)}`;

export const fetchState = (): Promise<ServerState> => call("GET", `${API}/state`);

export const putConfig = (config: DirConfig): Promise<{ saved: string }> =>
  call("PUT", `${API}/configs/${encodeURIComponent(config.dir)}`, JSON.stringify(config), "application/json");

/** Writes <dir>/<name>_fixed.png. */
export const putFixed = (dir: string, file: string, png: Blob): Promise<{ written: string }> =>
  call("PUT", `${API}/fixed/${sheetPath(dir, file)}`, png, "image/png");

/** Removes <dir>/<name>_fixed.png (no error when there is none). */
export const deleteFixed = (dir: string, file: string): Promise<{ deleted: string | null }> =>
  call("DELETE", `${API}/fixed/${sheetPath(dir, file)}`);

export const imageUrl = (dir: string, file: string): string =>
  `${API}/image?dir=${encodeURIComponent(dir)}&file=${encodeURIComponent(file)}`;

/** Decoded source sheets, loaded once each (until clear()). */
export class SheetCache {
  private readonly bitmaps = new Map<string, Promise<ImageBitmap>>();

  get(dir: string, file: string): Promise<ImageBitmap> {
    const key = `${dir}/${file}`;
    let bitmap = this.bitmaps.get(key);
    if (!bitmap) {
      bitmap = fetch(imageUrl(dir, file)).then(async (r) => {
        if (!r.ok) throw new Error(`${key}: ${r.status}`);
        return createImageBitmap(await r.blob());
      });
      bitmap.catch(() => this.bitmaps.delete(key));
      this.bitmaps.set(key, bitmap);
    }
    return bitmap;
  }

  clear(): void {
    for (const bitmap of this.bitmaps.values()) void bitmap.then((b) => b.close(), () => {});
    this.bitmaps.clear();
  }
}
