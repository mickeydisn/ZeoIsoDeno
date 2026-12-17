/// <reference lib="dom" />
/** Client of the Animation Variants API (configFiles.ts). */
import { fetchJson, jsonBody, okOrThrow } from "../../../libs/web/http.ts";
import { configClient } from "../../../libs/web/configClient.ts";
import type { ServerState, Variant } from "./types.ts";

const API = "./api";

export const fetchState = (): Promise<ServerState> => fetchJson(`${API}/state`, { cache: "no-store" });

export const imageUrl = (file: string): string => `${API}/image?file=${encodeURIComponent(file)}`;

/** Saves a variant; `create` refuses to replace an existing one. Returns it as stored. */
export const saveVariant = (v: Variant, create = false): Promise<{ saved: string; variant: Variant }> =>
  fetchJson(`${API}/variants/${encodeURIComponent(v.name)}${create ? "?new=1" : ""}`, configClient.sign(jsonBody("PUT", v)));

export const deleteVariant = (name: string): Promise<{ deleted: string }> =>
  fetchJson(`${API}/variants/${encodeURIComponent(name)}`, configClient.sign({ method: "DELETE" }));

/** Writes img/asset-gen/<dir>/<file>. */
export const putExport = (dir: string, file: string, png: Blob): Promise<{ written: string }> =>
  fetchJson(`${API}/export/${encodeURIComponent(dir)}/${encodeURIComponent(file)}`, {
    method: "PUT",
    body: png,
    headers: { "Content-Type": "image/png" },
  });

/** The pixels of a reference sheet. */
export async function loadSheetPixels(file: string): Promise<ImageData> {
  const res = await okOrThrow(await fetch(imageUrl(file), { cache: "no-cache" }));
  const bitmap = await createImageBitmap(await res.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(bitmap, 0, 0);
  bitmap.close();
  return g.getImageData(0, 0, canvas.width, canvas.height);
}
