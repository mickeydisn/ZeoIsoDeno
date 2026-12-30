/**
 * Server-side helpers shared by the config store, the server readers and the apps' configFiles.ts:
 * the repository root, JSON folders, atomic writes, file checks, PNG sizes and error answers. Deno and oak only here; the pure parts are in
 * libs/engine.
 */
import type { Context } from "https://deno.land/x/oak/mod.ts";
import { PNG_HEADER_BYTES, pngHeaderSize } from "@iso-engine/raster/png.ts";

/** The repository root (absolute, no trailing slash). */
export const REPO_ROOT = decodeURIComponent(new URL("../../", import.meta.url).pathname)
  .replace(/^\/([A-Za-z]:)/, "$1")
  .replace(/\/$/, "");

/** The text of a file, or null when there is none. */
export const readTextIfAny = (path: string): Promise<string | null> =>
  Deno.readTextFile(path).catch((error) => {
    if (error instanceof Deno.errors.NotFound) return null;
    throw error;
  });

/** Names (no .json) of the JSON files of `dir` that `name` accepts, sorted; none for a missing folder. */
export async function jsonNames(dir: string, name?: RegExp): Promise<string[]> {
  const names: string[] = [];
  try {
    for await (const e of Deno.readDir(dir)) {
      if (!e.isFile || !e.name.endsWith(".json")) continue;
      const n = e.name.slice(0, -5);
      if (!name || name.test(n)) names.push(n);
    }
  } catch (error) {
    if (!(error instanceof Deno.errors.NotFound)) throw error;
  }
  return names.sort();
}

/** The text of each of these JSON files, by name, in name order. */
export async function readJsonTexts(dir: string, name?: RegExp): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const n of await jsonNames(dir, name)) out[n] = await Deno.readTextFile(`${dir}/${n}.json`);
  return out;
}

/** Writes through a temporary file then a rename: readers never see half a file. */
export async function atomicWrite(path: string, data: string | Uint8Array): Promise<void> {
  const cut = path.lastIndexOf("/");
  await Deno.mkdir(path.slice(0, cut), { recursive: true });
  const tmp = `${path.slice(0, cut)}/.${path.slice(cut + 1)}.${crypto.randomUUID().slice(0, 8)}.tmp`;
  await (typeof data === "string" ? Deno.writeTextFile(tmp, data) : Deno.writeFile(tmp, data));
  try {
    await Deno.rename(tmp, path);
  } catch (error) {
    await Deno.remove(tmp).catch(() => {});
    throw error;
  }
}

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

/** Answers with the PNG file, which the browser must ask for again each time. */
export async function sendPng(ctx: Context, path: string): Promise<void> {
  ctx.response.type = "image/png";
  ctx.response.headers.set("Cache-Control", "no-cache");
  ctx.response.body = await Deno.readFile(path);
}

/** Answers `status` with `{ error: message }`, the shape every app UI shows. */
export function fail(ctx: Context, status: number, message: string): void {
  ctx.response.status = status;
  ctx.response.body = { error: message };
}
