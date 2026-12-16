/**
 * Composer config files: the JSON files of IsoConf/asset-composer/.
 *
 * Each file is a conf-composer.json (version 2) plus `folder`: the working
 * folder, relative to the repository root (e.g. "img/save/2026/base").
 * `input_path` and `output_path` stay relative to that folder.
 *
 *   GET  /asset-composer/api/configs                  -> [{ name, folder, source, target, groups }, ...]
 *   GET  /asset-composer/api/sources                  -> the folders of img/asset-gen, their config,
 *                                                 and the tile iso of their rows (Sheet Editor)
 *   POST /asset-composer/api/sources/:dir             -> create IsoConf/asset-composer/<dir>.json for
 *                                                 img/asset-gen/<dir> (409 if it exists)
 *   GET /asset-composer/api/configs/:name            -> the file
 *   PUT /asset-composer/api/configs/:name            -> save the body (JSON with a `folder`)
 *   GET /asset-composer/api/configs/:name/list?path= -> PNG names directly in <folder>/<path>
 *   GET /asset-composer/api/configs/:name/file?path= -> the file <folder>/<path>
 *                                                 (its _fixed.png in img/asset-gen, see below)
 *   PUT /asset-composer/api/configs/:name/file?path= -> write the body into <folder>/<path>
 *   DELETE /asset-composer/api/configs/:name/file?path= -> delete <folder>/<path>, only an
 *                                                 exported animation (<dir>/anim-<n>.png), and
 *                                                 its folder once empty
 *
 * Names are restricted to [A-Za-z0-9_-]; paths cannot leave their root.
 *
 * Fixed sheets: in img/asset-gen, <name>.png is read from <name>_fixed.png
 * when the Sheet Editor wrote one (lib/engine/asset/fixedSheet.ts). The list and the
 * configs only show <name>.png.
 *
 * Asset configs: the config <dir>.json of img/asset-gen/<dir> has
 * folder "img", input_path "asset-gen/<dir>" and output_path "asset-opti/<dir>",
 * so its export lands where the Asset Manager and the game read the sheets.
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../lib/server/webApp.ts";
import { exists, fail, readPngSize } from "../lib/server/files.ts";
import { ASSET_GEN_DIRECTORY_PATH, COMPOSER_CONF_DIR, SHEET_EDITOR_CONF_DIR } from "../../IsoConf/Constant.ts";
import { CELL_H, derivedRows, parseConfig as parseSheetConfig } from "../lib/engine/asset/sheet/model.ts";
import { tileIsoToFile } from "../lib/engine/asset/tileIso/model.ts";
import { readAssetConfFiles } from "../../IsoGame/mapIso/asset/assetConfigFiles.ts";
import { sourceSheets } from "../lib/engine/asset/fixedSheet.ts";
import { NOT_USED } from "../lib/engine/asset/composer/constants.ts";
import { inferLayout, layoutGeometry, unitCount } from "../lib/engine/asset/composer/layout.ts";
import { assetPaths, type ConfigSummary, folderOf, joinPath as join, summarize } from "../lib/engine/asset/composer/summary.ts";
import { cleanRel } from "../lib/engine/core/path.ts";
import { isAnimFileName } from "../lib/engine/asset/animFolder.ts";

export { assetPaths, type ConfigSummary, summarize };

export const CONFIG_DIR = pathFrom(import.meta.url, `../../${COMPOSER_CONF_DIR}`);
/** The repository root: `folder` is relative to it. */
export const REPO_ROOT = pathFrom(import.meta.url, "../..").replace(/\/$/, "");

const NAME = /^[A-Za-z0-9_-]{1,64}$/;
const pathOf = (name: string) => `${CONFIG_DIR}/${name}.json`;

export async function listConfigs(): Promise<ConfigSummary[]> {
  const list: ConfigSummary[] = [];
  for await (const e of Deno.readDir(CONFIG_DIR)) {
    if (!e.isFile || !e.name.endsWith(".json")) continue;
    const name = e.name.slice(0, -5);
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(await Deno.readTextFile(pathOf(name)));
    } catch { /* listed with no folder and no group */ }
    list.push(summarize(name, parsed));
  }
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

// ---------- asset configs (img/asset-gen/<dir>) ----------

/** Width and height of a PNG, from its IHDR chunk; throws if the file is not a PNG. */
export async function pngSize(path: string): Promise<{ width: number; height: number }> {
  const size = await readPngSize(path);
  if (!size) throw new Error(`${path}: not a PNG`);
  return size;
}

/** The PNG names directly in `dir`, sorted. */
async function pngsIn(dir: string): Promise<string[]> {
  const names: string[] = [];
  for await (const e of Deno.readDir(dir)) {
    if (e.isFile && e.name.toLowerCase().endsWith(".png")) names.push(e.name);
  }
  return names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

/** img/asset-gen, absolute, with a trailing "/". */
const GEN_ROOT = join(REPO_ROOT, cleanRel(ASSET_GEN_DIRECTORY_PATH)) + "/";
const inGen = (path: string) => path.startsWith(GEN_ROOT);

/** The sheets of `dir`: in img/asset-gen, one per original name (fixed files read in its place). */
async function sheetsIn(dir: string) {
  const names = await pngsIn(dir);
  return inGen(dir + "/") ? sourceSheets(names) : names.map((name) => ({ name, file: name, fixed: false }));
}

/** The file to read for `path`: <name>_fixed.png in img/asset-gen when it exists. */
async function readablePath(path: string): Promise<string> {
  if (!inGen(path) || !path.toLowerCase().endsWith(".png")) return path;
  const cut = path.lastIndexOf("/") + 1;
  const sheet = sourceSheets(await pngsIn(path.slice(0, cut - 1)).catch(() => []))
    .find((s) => s.name === path.slice(cut));
  return sheet ? path.slice(0, cut) + sheet.file : path;
}

/** imgType of each sheet an Asset Manager config reads, by src (relative to img/asset-opti). */
export async function assetImgTypes(): Promise<Map<string, string>> {
  const files = await readAssetConfFiles();
  return new Map(files.map(({ config }) => [String(config.src ?? "").replace(/^\.?\//, ""), config.imgType ?? "default"]));
}

/**
 * A new config for img/asset-gen/<dir>: one group per sheet, named after the
 * file, with every row of the sheet and no tuning. Each sheet gets the layout
 * the Asset Manager gives img/asset-opti/<dir>/<file> (else one guessed from
 * its width), so rows are whole assets. Exported as is, it gives back the
 * same sheets in img/asset-opti/<dir>/.
 */
export async function newAssetConfig(dir: string): Promise<Record<string, unknown>> {
  const paths = assetPaths(dir);
  const source = join(REPO_ROOT, paths.folder, paths.input_path);
  const types = await assetImgTypes();
  const sheets: Record<string, { scale: number; offset_x: number; offset_y: number; layout: string }> = {};
  const groups: { name: string; rows: unknown[] }[] = [{ name: NOT_USED, rows: [] }];
  for (const { name: file, file: read } of await sheetsIn(source)) {
    const { width, height } = await pngSize(join(source, read));
    const layout = inferLayout(width, types.get(`${dir}/${file}`));
    const blank = () => layoutGeometry(layout).cells.map(() => ({ offset_x: 0, offset_y: 0, scale: 1 }));
    sheets[file] = { scale: 1, offset_x: 0, offset_y: 0, layout };
    let name = file.replace(/\.png$/i, "");
    for (let n = 2; groups.some((g) => g.name === name); n++) name = `${file.replace(/\.png$/i, "")}-${n}`;
    groups.push({
      name,
      rows: Array.from({ length: unitCount(height, layout) }, (_, index) => ({ file, index, cells: blank() })),
    });
  }
  return {
    version: 2,
    ...paths,
    image_scale: 0.5,
    active_group: groups[1]?.name ?? NOT_USED,
    show_tiles: true,
    show_form: true,
    sheets,
    groups,
  };
}

/** A folder of img/asset-gen: its PNG sheets and the config that reads it. */
export interface SourceDirSummary {
  dir: string;
  sheets: number;
  files: string[];
  /** The files read from their <name>_fixed.png (Sheet Editor). */
  fixed: string[];
  config: string | null;
  /**
   * The tile iso the Sheet Editor sets: by file, then by its row of 224px
   * (tileIsoToFile); its generated rows (under the source rows of the _fixed
   * file) have theirs.
   */
  tiles: Record<string, Record<string, Record<string, string | number | boolean>>>;
}

/**
 * The tile iso of the rows of img/asset-gen/<dir>, from
 * IsoConf/asset-sheet-editor/<dir>.json ({} without one), the generated rows
 * included (numbered after the source rows).
 */
async function sheetTiles(dir: string): Promise<SourceDirSummary["tiles"]> {
  let raw: unknown;
  try {
    raw = JSON.parse(await Deno.readTextFile(join(REPO_ROOT, cleanRel(SHEET_EDITOR_CONF_DIR), `${dir}.json`)));
  } catch {
    return {};
  }
  const out: SourceDirSummary["tiles"] = {};
  for (const [file, mods] of Object.entries(parseSheetConfig(raw, dir).sheets)) {
    const rows = Object.entries(mods.tiles).map(([row, conf]) => [row, tileIsoToFile(conf)]);
    const derived = derivedRows(mods, Infinity);
    if (derived.length) {
      const count = await sourceRowCount(dir, file, derived.length);
      if (count !== null) {
        derivedRows(mods, count).forEach((d, i) => rows.push([String(count + i), tileIsoToFile(d.conf)]));
      }
    }
    if (rows.length) out[file] = Object.fromEntries(rows);
  }
  return out;
}

/**
 * Source rows of sheet `file` of img/asset-gen/<dir>: its own PNG's, else
 * its _fixed one's without its `derived` generated rows; null when neither
 * is read.
 */
async function sourceRowCount(dir: string, file: string, derived: number): Promise<number | null> {
  const at = (name: string) => readPngSize(join(REPO_ROOT, cleanRel(ASSET_GEN_DIRECTORY_PATH), dir, name)).catch(() => null);
  const own = await at(file);
  if (own) return Math.ceil(own.height / CELL_H);
  const fixed = await at(file.replace(/\.png$/i, "_fixed.png"));
  return fixed ? Math.max(0, Math.ceil(fixed.height / CELL_H) - derived) : null;
}

/** The folders of img/asset-gen that hold PNG sheets, with the config that reads each. */
export async function listSources(): Promise<{ root: string; dirs: SourceDirSummary[] }> {
  const root = cleanRel(ASSET_GEN_DIRECTORY_PATH);
  const configs = await listConfigs();
  const dirs: SourceDirSummary[] = [];
  for await (const e of Deno.readDir(join(REPO_ROOT, root))) {
    if (!e.isDirectory) continue;
    const sheets = await sheetsIn(join(REPO_ROOT, root, e.name));
    if (!sheets.length) continue;
    const config = configs.find((c) => c.source === join(root, e.name))?.name ?? null;
    const files = sheets.map((s) => s.name);
    const fixed = sheets.filter((s) => s.fixed).map((s) => s.name);
    dirs.push({ dir: e.name, sheets: files.length, files, fixed, config, tiles: await sheetTiles(e.name) });
  }
  return { root, dirs: dirs.sort((a, b) => a.dir.localeCompare(b.dir)) };
}

/** Writes IsoConf/asset-composer/<dir>.json for img/asset-gen/<dir>; false if it exists. */
export async function createAssetConfig(dir: string): Promise<boolean> {
  if (await exists(pathOf(dir))) return false;
  const config = await newAssetConfig(dir);
  await Deno.writeTextFile(pathOf(dir), JSON.stringify(config, null, 2) + "\n", { createNew: true });
  return true;
}

type NamedContext = Context & { params: { name?: string } };

/** The :name param of an existing config, or null after answering 400/404. */
async function nameParam(ctx: NamedContext): Promise<string | null> {
  const name = ctx.params.name ?? "";
  if (!NAME.test(name)) {
    fail(ctx, 400, "name: letters, digits, _ and - only");
    return null;
  }
  if (!(await exists(pathOf(name)))) {
    fail(ctx, 404, `${name}.json not found`);
    return null;
  }
  return name;
}

/** Absolute path of `?path=` inside the config's folder, or null after answering. */
async function folderPath(ctx: NamedContext): Promise<string | null> {
  const name = await nameParam(ctx);
  if (!name) return null;
  const folder = folderOf(JSON.parse(await Deno.readTextFile(pathOf(name))));
  if (!folder) {
    fail(ctx, 400, `${name}.json has no "folder"`);
    return null;
  }
  return join(REPO_ROOT, folder, cleanRel(ctx.request.url.searchParams.get("path")));
}

/** Adds the API routes. Register before the static routes of mountWebApp. */
export function addConfigRoutes(router: Router): void {
  router.get("/asset-composer/api/configs", async (ctx) => {
    ctx.response.body = await listConfigs();
  });

  router.get("/asset-composer/api/sources", async (ctx) => {
    ctx.response.body = await listSources();
  });

  router.post("/asset-composer/api/sources/:dir", async (ctx) => {
    const dir = ctx.params.dir ?? "";
    if (!NAME.test(dir)) return fail(ctx, 400, "folder: letters, digits, _ and - only");
    const path = join(REPO_ROOT, cleanRel(ASSET_GEN_DIRECTORY_PATH), dir);
    if (!(await exists(path))) return fail(ctx, 404, `${ASSET_GEN_DIRECTORY_PATH}/${dir} not found`);
    if (!(await createAssetConfig(dir))) return fail(ctx, 409, `${dir}.json already exists`);
    ctx.response.status = 201;
    ctx.response.body = { created: dir };
  });

  router.get("/asset-composer/api/configs/:name", async (ctx) => {
    const name = await nameParam(ctx);
    if (!name) return;
    ctx.response.type = "application/json";
    ctx.response.body = await Deno.readTextFile(pathOf(name));
  });

  router.put("/asset-composer/api/configs/:name", async (ctx) => {
    const name = await nameParam(ctx);
    if (!name) return;
    const text = await ctx.request.body.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      return fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    }
    if (!folderOf(parsed)) return fail(ctx, 400, `"folder" is missing`);
    await Deno.writeTextFile(pathOf(name), text.endsWith("\n") ? text : text + "\n");
    ctx.response.body = { saved: name };
  });

  router.get("/asset-composer/api/configs/:name/list", async (ctx) => {
    const dir = await folderPath(ctx);
    if (!dir) return;
    if (!(await exists(dir))) return fail(ctx, 404, "folder not found");
    ctx.response.body = (await sheetsIn(dir)).map((s) => s.name);
  });

  router.get("/asset-composer/api/configs/:name/file", async (ctx) => {
    const asked = await folderPath(ctx);
    if (!asked) return;
    const path = await readablePath(asked);
    if (!(await exists(path))) return fail(ctx, 404, "file not found");
    ctx.response.type = path.toLowerCase().endsWith(".png") ? "image/png" : "application/octet-stream";
    ctx.response.body = await Deno.readFile(path);
  });

  router.put("/asset-composer/api/configs/:name/file", async (ctx) => {
    const path = await folderPath(ctx);
    if (!path) return;
    await Deno.mkdir(path.slice(0, path.lastIndexOf("/")), { recursive: true });
    await Deno.writeFile(path, new Uint8Array(await ctx.request.body.arrayBuffer()));
    ctx.response.body = { written: ctx.request.url.searchParams.get("path") };
  });

  router.delete("/asset-composer/api/configs/:name/file", async (ctx) => {
    const path = await folderPath(ctx);
    if (!path) return;
    const parsed = JSON.parse(await Deno.readTextFile(pathOf(ctx.params.name!)));
    const output = join(REPO_ROOT, folderOf(parsed), cleanRel(parsed?.output_path));
    const cut = path.lastIndexOf("/");
    // Only the files of an animation folder of the export: sheets and other exports are never deleted here.
    if (!path.startsWith(output + "/") || path.slice(0, cut) === output || !isAnimFileName(path.slice(cut + 1))) {
      return fail(ctx, 400, "only an exported animation (<output>/<group>/anim-<n>.png) can be deleted");
    }
    if (!(await exists(path))) return fail(ctx, 404, "file not found");
    await Deno.remove(path);
    // The animation folder goes with its last file.
    const dir = path.slice(0, cut);
    let empty = true;
    for await (const _ of Deno.readDir(dir)) {
      empty = false;
      break;
    }
    if (empty) await Deno.remove(dir);
    ctx.response.body = { deleted: ctx.request.url.searchParams.get("path") };
  });
}
