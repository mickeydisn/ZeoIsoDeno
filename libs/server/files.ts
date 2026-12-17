/**
 * Server-side helpers shared by the apps' configFiles.ts: file checks, PNG
 * sizes and error answers. Deno and oak only here; the pure parts are in
 * libs/engine.
 */
import type { Context } from "https://deno.land/x/oak/mod.ts";
import { PNG_HEADER_BYTES, pngHeaderSize } from "@iso-engine/raster/png.ts";

/** The path exists (file or folder). */
export async function exists(path: string): Promise<boolean> {
  try {
    await Deno.stat(path);
    return true;
  } catch {
    return false;
  }
}

/** Width and height of a PNG file from its header, without decoding it; null if it is not a PNG. */
export async function readPngSize(
  path: string,
): Promise<{ width: number; height: number } | null> {
  const file = await Deno.open(path);
  try {
    const head = new Uint8Array(PNG_HEADER_BYTES);
    let read = 0;
    while (read < head.length) {
      const n = await file.read(head.subarray(read));
      if (n === null) break;
      read += n;
    }
    return pngHeaderSize(head.subarray(0, read));
  } finally {
    file.close();
  }
}

/** Answers `status` with `{ error: message }`, the shape every app UI shows. */
export function fail(ctx: Context, status: number, message: string): void {
  ctx.response.status = status;
  ctx.response.body = { error: message };
}
