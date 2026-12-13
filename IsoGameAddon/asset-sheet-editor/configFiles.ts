/**
 * Sheet Editor API: the source sheets of img/asset-gen/<dir>/ (never the
 * _fixed ones), their modifiers in IsoConf/sheet-editor/<dir>.json, and the
 * <name>_fixed.png the browser renders from them.
 *
 *   GET    /asset-sheet-editor/api/state                -> { root, confDir, dirs: [{ dir, files, config, added, missing }] }
 *                                                   (creates or completes IsoConf/sheet-editor/<dir>.json:
 *                                                   one entry per PNG of the folder, new files included)
 *   GET    /asset-sheet-editor/api/image?dir=&file=     -> a source PNG
 *   PUT    /asset-sheet-editor/api/configs/:dir         -> save (validated, then formatted: model.ts)
 *   PUT    /asset-sheet-editor/api/fixed/:dir/:file     -> write the body (PNG) as <dir>/<name>_fixed.png
 *   DELETE /asset-sheet-editor/api/fixed/:dir/:file     -> remove <dir>/<name>_fixed.png (if any)
 *
 * A <name>_fixed.png with no <name>.png is the source of <name>.png: both
 * routes copy it to <name>.png before replacing or removing it.
 *
 * The Row Composer reads <name>_fixed.png in place of <name>.png
 * (lib/web/fixedSheet.ts).
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../lib/server/webApp.ts";
import { ASSET_CONF_NAME, ASSET_GEN_DIRECTORY_PATH, SHEET_EDITOR_CONF_DIR } from "../../IsoConf/Constant.ts";
import { fixedName, isFixedName, originalName } from "../lib/web/fixedSheet.ts";
import { formatConfig, parseConfig, syncSheets, validateConfig } from "./web/model.ts";
import type { ServerState, SheetFile, SourceDir } from "./web/types.ts";

export const API = "/asset-sheet-editor/api";
export const GEN_ABS = pathFrom(import.meta.url, `../../${ASSET_GEN_DIRECTORY_PATH}`).replace(/\/$/, "");
export const CONF_ABS = pathFrom(import.meta.url, `../../${SHEET_EDITOR_CONF_DIR}`).replace(/\/$/, "");

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

async function exists(path: string): Promise<boolean> {
  try {
    await Deno.stat(path);
    return true;
  } catch {
    return false;
  }
}

/** Width and height from the PNG header (IHDR), without decoding the image. */
async function pngSize(path: string): Promise<{ width: number; height: number }> {
  const file = await Deno.open(path);
  try {
    const head = new Uint8Array(24);
    let read = 0;
    while (read < 24) {
      const n = await file.read(head.subarray(read));
      if (n === null) break;
      read += n;
    }
    const view = new DataView(head.buffer);
    return read === 24 ? { width: view.getUint32(16), height: view.getUint32(20) } : { width: 0, height: 0 };
  } finally {
    file.close();
  }
}

/**
 * The source sheets of `dir` (absolute), sorted: every PNG but the _fixed
 * ones. A <name>_fixed.png with no <name>.png is listed as <name>.png, read
 * from the _fixed file (onlyFixed) until a save copies it to <name>.png.
 */
export async function sourceFiles(dir: string): Promise<SheetFile[]> {
  const names = new Set<string>();
  for await (const e of Deno.readDir(dir)) {
    if (e.isFile && e.name.toLowerCase().endsWith(".png")) names.add(e.name);
  }
  const files: SheetFile[] = [];
  for (const name of names) {
    if (!isFixedName(name)) {
      files.push({ name, ...await pngSize(`${dir}/${name}`), fixed: names.has(fixedName(name)) });
    } else if (!names.has(originalName(name))) {
      files.push({ name: originalName(name), ...await pngSize(`${dir}/${name}`), fixed: true, onlyFixed: true });
    }
  }
  return files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/**
 * The config of img/asset-gen/<dir> with an entry for each of `files`:
 * IsoConf/sheet-editor/<dir>.json is created, or rewritten when new files
 * were found. A file that cannot be parsed is left untouched.
 */
export async function syncConfig(dir: string, files: string[]): Promise<Omit<SourceDir, "files">> {
  const path = `${CONF_ABS}/${dir}.json`;
  let text: string | null = null;
  try {
    text = await Deno.readTextFile(path);
  } catch (error) {
    if (!(error instanceof Deno.errors.NotFound)) throw error;
  }
  let raw: unknown = null;
  try {
    raw = text === null ? null : JSON.parse(text);
  } catch (error) {
    const config = parseConfig(null, dir);
    return { dir, config, ...syncSheets(config, files), error: `${dir}.json: ${(error as Error).message}` };
  }
  const config = parseConfig(raw, dir);
  const sync = syncSheets(config, files);
  const out = formatConfig(config);
  if (out !== text) {
    await Deno.mkdir(CONF_ABS, { recursive: true });
    await Deno.writeTextFile(path, out);
  }
  return { dir, config, ...sync };
}

/** Every folder of img/asset-gen with source sheets, and its config (synced with the folder). */
export async function readState(): Promise<ServerState> {
  const dirs: SourceDir[] = [];
  for await (const e of Deno.readDir(GEN_ABS)) {
    if (!e.isDirectory || !ASSET_CONF_NAME.test(e.name)) continue;
    const files = await sourceFiles(`${GEN_ABS}/${e.name}`);
    if (!files.length) continue;
    const synced = await syncConfig(e.name, files.map((f) => f.name));
    if (synced.error) console.error(`sheet-editor: ${synced.error}`);
    dirs.push({ ...synced, files });
  }
  return {
    root: ASSET_GEN_DIRECTORY_PATH,
    confDir: SHEET_EDITOR_CONF_DIR,
    dirs: dirs.sort((a, b) => a.dir.localeCompare(b.dir)),
  };
}

function fail(ctx: Context, status: number, message: string): void {
  ctx.response.status = status;
  ctx.response.body = { error: message };
}

/** The absolute folder of `dir`, or null after answering 400/404. */
async function dirParam(ctx: Context, dir: string): Promise<string | null> {
  if (!ASSET_CONF_NAME.test(dir)) {
    fail(ctx, 400, "folder: letters, digits, _ and - only");
    return null;
  }
  const path = `${GEN_ABS}/${dir}`;
  if (!(await exists(path))) {
    fail(ctx, 404, `${ASSET_GEN_DIRECTORY_PATH}/${dir} not found`);
    return null;
  }
  return path;
}

/**
 * The absolute path of source sheet `file` of `dir` (its _fixed file when
 * the original is missing), or null after answering.
 */
async function sheetParam(ctx: Context, dir: string, file: string): Promise<string | null> {
  const folder = await dirParam(ctx, dir);
  if (!folder) return null;
  if (!/^[^/\\]+\.png$/i.test(file) || file.startsWith(".") || isFixedName(file)) {
    fail(ctx, 400, `${file}: not a source PNG`);
    return null;
  }
  for (const path of [`${folder}/${file}`, `${folder}/${fixedName(file)}`]) {
    if (await exists(path)) return path;
  }
  fail(ctx, 404, `${dir}/${file} not found`);
  return null;
}

/**
 * Before the _fixed file of a sheet with no original is replaced or removed,
 * copies it to <name>.png: it is the only copy of the source.
 */
async function keepSource(folder: string, file: string): Promise<void> {
  const original = `${folder}/${file}`;
  if (!(await exists(original))) await Deno.copyFile(`${folder}/${fixedName(file)}`, original);
}

type Params = { dir?: string; file?: string };

/** Adds the API routes. Register before the static routes of mountWebApp. */
export function addConfigRoutes(router: Router): void {
  router.get(`${API}/state`, async (ctx) => {
    ctx.response.body = await readState();
  });

  router.get(`${API}/image`, async (ctx) => {
    const q = ctx.request.url.searchParams;
    const path = await sheetParam(ctx, q.get("dir") ?? "", q.get("file") ?? "");
    if (!path) return;
    ctx.response.type = "image/png";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await Deno.readFile(path);
  });

  router.put(`${API}/configs/:dir`, async (ctx) => {
    const dir = (ctx.params as Params).dir ?? "";
    if (!(await dirParam(ctx, dir))) return;
    let raw: unknown;
    try {
      raw = JSON.parse(await ctx.request.body.text());
    } catch (e) {
      return fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    }
    const errors = validateConfig(dir, raw);
    if (errors.length) return fail(ctx, 400, errors.join("; "));
    await Deno.mkdir(CONF_ABS, { recursive: true });
    await Deno.writeTextFile(`${CONF_ABS}/${dir}.json`, formatConfig(parseConfig(raw, dir)));
    ctx.response.body = { saved: `${SHEET_EDITOR_CONF_DIR}/${dir}.json` };
  });

  router.put(`${API}/fixed/:dir/:file`, async (ctx) => {
    const { dir = "", file = "" } = ctx.params as Params;
    const path = await sheetParam(ctx, dir, file);
    if (!path) return;
    const bytes = new Uint8Array(await ctx.request.body.arrayBuffer());
    if (!PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return fail(ctx, 400, "the body is not a PNG");
    await keepSource(`${GEN_ABS}/${dir}`, file);
    const out = `${GEN_ABS}/${dir}/${fixedName(file)}`;
    await Deno.writeFile(out, bytes);
    ctx.response.body = { written: `${ASSET_GEN_DIRECTORY_PATH}/${dir}/${fixedName(file)}` };
  });

  router.delete(`${API}/fixed/:dir/:file`, async (ctx) => {
    const { dir = "", file = "" } = ctx.params as Params;
    const path = await sheetParam(ctx, dir, file);
    if (!path) return;
    const out = `${GEN_ABS}/${dir}/${fixedName(file)}`;
    const had = await exists(out);
    if (had) {
      await keepSource(`${GEN_ABS}/${dir}`, file);
      await Deno.remove(out);
    }
    ctx.response.body = { deleted: had ? `${ASSET_GEN_DIRECTORY_PATH}/${dir}/${fixedName(file)}` : null };
  });
}
