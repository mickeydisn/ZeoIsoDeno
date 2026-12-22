/**
 * Sheet Editor API: the source sheets of img/asset-gen/<dir>/ (never the
 * _fixed ones), their modifiers in iso-config/asset-sheet-editor/<dir>.json, and the
 * <name>_fixed.png the browser renders from them.
 *
 *   GET    /asset-sheet-editor/api/state                -> { root, confDir, dirs: [{ dir, files, config, added, missing }] }
 *                                                   (creates or completes iso-config/asset-sheet-editor/<dir>.json:
 *                                                   one entry per PNG of the folder, new files included)
 *   GET    /asset-sheet-editor/api/image?dir=&file=     -> a source PNG
 *   PUT    /asset-sheet-editor/api/configs/:dir         -> save (validated, then formatted: model.ts)
 *   POST   /asset-sheet-editor/api/rename/:dir          -> { from, to }: rename <from>.png and <from>_fixed.png,
 *                                                   and the sheet in <dir>.json and in the Row Composer
 *                                                   configs of the folder (@iso-engine/asset/sheet/rename.ts)
 *
 * Configs are written through the config store (lib/server/config). The
 * <name>_fixed.png are not written here: the store's pipeline renders them
 * when the config (or a source PNG) changes, then exports what reads them.
 *
 * The Row Composer reads <name>_fixed.png in place of <name>.png
 * (@iso-engine/asset/fixedSheet.ts).
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { pathFrom } from "../../libs/server/webApp.ts";
import { exists, fail, readPngSize } from "../../libs/server/files.ts";
import {
  ASSET_CONF_NAME,
  ASSET_GEN_DIRECTORY_PATH,
  COMPOSER_CONF_DIR,
  SHEET_EDITOR_CONF_DIR,
} from "@iso-engine/config/paths.ts";
import {
  fixedName,
  isFixedName,
  originalName,
} from "@iso-engine/asset/fixedSheet.ts";
import {
  formatConfig,
  parseConfig,
  syncSheets,
} from "@iso-engine/asset/sheet/model.ts";
import {
  type ConfigStore,
  configStore,
} from "../../libs/server/config/index.ts";
import { answerStoreError, writerOf } from "../../libs/server/config/http.ts";
import {
  namesSheet,
  renameSheetIn,
  sheetFileName,
  sheetNameError,
} from "@iso-engine/asset/sheet/rename.ts";
import { summarize } from "@iso-engine/asset/composer/summary.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import type { ServerState, SheetFile, SourceDir } from "./web/types.ts";
import { writeAssetConfig } from "../../libs/server/assetWrites.ts";

export const API = "/asset-sheet-editor/api";
export const GEN_ABS = pathFrom(
  import.meta.url,
  `../../${ASSET_GEN_DIRECTORY_PATH}`,
).replace(/\/$/, "");
export const CONF_ABS = pathFrom(
  import.meta.url,
  `../../${SHEET_EDITOR_CONF_DIR}`,
).replace(/\/$/, "");

/** Width and height from the PNG header, 0 x 0 if the file is not a PNG. */
const pngSize = async (path: string) =>
  (await readPngSize(path)) ?? { width: 0, height: 0 };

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
      files.push({
        name,
        ...await pngSize(`${dir}/${name}`),
        fixed: names.has(fixedName(name)),
      });
    } else if (!names.has(originalName(name))) {
      files.push({
        name: originalName(name),
        ...await pngSize(`${dir}/${name}`),
        fixed: true,
        onlyFixed: true,
      });
    }
  }
  return files.sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true })
  );
}

/**
 * The config of img/asset-gen/<dir> with an entry for each of `files`:
 * iso-config/asset-sheet-editor/<dir>.json is created, or rewritten when new files
 * were found. A file that cannot be parsed is left untouched.
 */
export async function syncConfig(
  dir: string,
  files: string[],
): Promise<Omit<SourceDir, "files">> {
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
    return {
      dir,
      config,
      ...syncSheets(config, files),
      error: `${dir}.json: ${(error as Error).message}`,
    };
  }
  const config = parseConfig(raw, dir);
  const sync = syncSheets(config, files);
  if (formatConfig(config) !== text) {
    await configStore.write("asset-sheet-editor", dir, config);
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
async function sheetParam(
  ctx: Context,
  dir: string,
  file: string,
): Promise<string | null> {
  const folder = await dirParam(ctx, dir);
  if (!folder) return null;
  if (
    !/^[^/\\]+\.png$/i.test(file) || file.startsWith(".") || isFixedName(file)
  ) {
    fail(ctx, 400, `${file}: not a source PNG`);
    return null;
  }
  for (const path of [`${folder}/${file}`, `${folder}/${fixedName(file)}`]) {
    if (await exists(path)) return path;
  }
  fail(ctx, 404, `${dir}/${file} not found`);
  return null;
}

/** A config to rewrite through the store: shown path, domain, name and the new value. */
interface ConfWrite {
  shown: string;
  domain: "asset-sheet-editor" | "asset-composer";
  name: string;
  value: unknown;
}

/**
 * Renames sheet `from` of img/asset-gen/<dir> (absolute `folder`) to `to`:
 * every config is read and renamed first (nothing is touched if one is in the
 * way), then the PNG files are moved, then the configs written through
 * `store` (whose pipeline then renders and exports again).
 * Returns the error to answer (status, message), or what changed.
 */
export async function renameSheet(
  dir: string,
  folder: string,
  from: string,
  to: string,
  store: ConfigStore = configStore,
  by?: string,
): Promise<
  { status: number; error: string } | { files: string[]; configs: string[] }
> {
  const pngs: string[] = [];
  for await (const e of Deno.readDir(folder)) {
    if (e.isFile && e.name.toLowerCase().endsWith(".png")) pngs.push(e.name);
  }
  const moves = [from, fixedName(from)].filter((n) => pngs.includes(n)).map((
    n,
  ) => [n, n === from ? to : fixedName(to)]);
  if (!moves.length) return { status: 404, error: `${dir}/${from} not found` };
  const ours = new Set([from, fixedName(from)].map((n) => n.toLowerCase()));
  const taken = [to, fixedName(to)].find((n) =>
    !ours.has(n.toLowerCase()) &&
    pngs.some((p) => p.toLowerCase() === n.toLowerCase())
  );
  if (taken) return { status: 409, error: `${dir}/${taken} already exists` };

  const writes: ConfWrite[] = [];
  // The Sheet Editor config of the folder.
  const sheetConf = await store.read("asset-sheet-editor", dir).catch(() =>
    null
  );
  if (sheetConf) {
    const config = parseConfig(sheetConf.value, dir);
    if (to !== from && to in config.sheets) {
      return {
        status: 409,
        error:
          `${SHEET_EDITOR_CONF_DIR}/${dir}.json already has ${to} (its PNG is gone): remove it first`,
      };
    }
    if (renameSheetIn(config, from, to)) {
      writes.push({
        shown: `${SHEET_EDITOR_CONF_DIR}/${dir}.json`,
        domain: "asset-sheet-editor",
        name: dir,
        value: config,
      });
    }
  }
  // The Row Composer configs that read the folder (one that cannot be read is not ours to fix: the composer reports it).
  const source = cleanRel(`${ASSET_GEN_DIRECTORY_PATH}/${dir}`);
  for (
    const { name, value } of (await store.readAll("asset-composer")).entries
  ) {
    if (summarize(name, value).source !== source) continue;
    if (to !== from && namesSheet(value, to)) {
      return {
        status: 409,
        error:
          `${COMPOSER_CONF_DIR}/${name}.json already has ${to} (its PNG is gone): remove it first`,
      };
    }
    if (renameSheetIn(value, from, to)) {
      writes.push({
        shown: `${COMPOSER_CONF_DIR}/${name}.json`,
        domain: "asset-composer",
        name,
        value,
      });
    }
  }

  const done: [string, string][] = [];
  try {
    for (const [a, b] of moves) {
      await Deno.rename(`${folder}/${a}`, `${folder}/${b}`);
      done.push([a, b]);
    }
  } catch (error) {
    for (const [a, b] of done.reverse()) {
      await Deno.rename(`${folder}/${b}`, `${folder}/${a}`).catch(() => {});
    }
    return {
      status: 500,
      error: `could not rename: ${(error as Error).message}`,
    };
  }
  for (const w of writes) {
    if (w.domain === "asset-composer") await writeAssetConfig(w.domain, w.name, w.value, { by }, store);
    else await store.write(w.domain, w.name, w.value, { by });
  }
  return {
    files: moves.map(([a, b]) =>
      `${ASSET_GEN_DIRECTORY_PATH}/${dir}/${a} -> ${b}`
    ),
    configs: writes.map((w) => w.shown),
  };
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
    try {
      const { changed } = await configStore.write(
        "asset-sheet-editor",
        dir,
        raw,
        { by: writerOf(ctx) },
      );
      ctx.response.body = {
        saved: `${SHEET_EDITOR_CONF_DIR}/${dir}.json`,
        changed,
      };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.post(`${API}/rename/:dir`, async (ctx) => {
    const dir = (ctx.params as Params).dir ?? "";
    const folder = await dirParam(ctx, dir);
    if (!folder) return;
    let body: { from?: unknown; to?: unknown };
    try {
      body = JSON.parse(await ctx.request.body.text());
    } catch (e) {
      return fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    }
    const from = String(body?.from ?? "");
    const to = sheetFileName(String(body?.to ?? ""));
    if (!from || isFixedName(from) || from.includes("/")) {
      return fail(ctx, 400, `${from}: not a source PNG`);
    }
    const invalid = sheetNameError(to);
    if (invalid) return fail(ctx, 400, invalid);
    if (to === from) return fail(ctx, 400, `${from}: same name`);
    const result = await renameSheet(
      dir,
      folder,
      from,
      to,
      configStore,
      writerOf(ctx),
    );
    if ("error" in result) return fail(ctx, result.status, result.error);
    ctx.response.body = { from, to, ...result };
  });
}
