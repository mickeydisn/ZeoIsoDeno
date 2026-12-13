/**
 * Asset Manager API: the PNG sheets of ASSET_DIRECTORY_PATH and their configs
 * in IsoConf/assets/ (one <group>.json per sheet).
 *
 *   GET    /asset-manager/api/state                  -> { imageDir, confDir, images, configs }
 *   GET    /asset-manager/api/image?path=            -> a PNG of the asset folder
 *   PUT    /asset-manager/api/configs/:name          -> save (validated, then formatted)
 *   PUT    /asset-manager/api/configs/:name?new=1    -> same, 409 if the file exists
 *   DELETE /asset-manager/api/configs/:name          -> delete the file
 *
 * File reading, validation and formatting: IsoGame/mapIso/asset/assetConfigFiles.ts
 * (shared with the game's GET /api/asset-config).
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import {
  ASSET_CONF_DIR,
  ASSET_CONF_VERSION,
  ASSET_DIRECTORY_PATH,
} from "../../IsoConf/Constant.ts";
import {
  ASSET_CONF_ABS,
  ASSET_IMG_ABS,
  assetConfPath,
  formatAssetConf,
  readAssetConfFiles,
  validateAssetConf,
} from "../../IsoGame/mapIso/asset/assetConfigFiles.ts";
import type { TypeAssetGroupConfig } from "../../IsoGame/mapIso/asset/assetOptiConfig.ts";

export const API = "/asset-manager/api";

/** A PNG sheet of the asset folder; `path` is relative to it. */
export interface SheetInfo {
  path: string;
  width: number;
  height: number;
}

/** "a\\b/./../c/" -> "a/b/c": a relative path that cannot leave its root. */
function cleanRel(path: unknown): string {
  return String(path ?? "")
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part && part !== "." && part !== "..")
    .join("/");
}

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

/** Every PNG under the asset folder, recursively, sorted by path. */
export async function listSheets(dir = ASSET_IMG_ABS, prefix = ""): Promise<SheetInfo[]> {
  const sheets: SheetInfo[] = [];
  for await (const e of Deno.readDir(dir)) {
    if (e.name.startsWith(".")) continue;
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory) sheets.push(...await listSheets(`${dir}/${e.name}`, rel));
    else if (e.isFile && e.name.toLowerCase().endsWith(".png")) {
      sheets.push({ path: rel, ...await pngSize(`${dir}/${e.name}`) });
    }
  }
  return sheets.sort((a, b) => a.path.localeCompare(b.path));
}

function fail(ctx: Context, status: number, message: string): void {
  ctx.response.status = status;
  ctx.response.body = { error: message };
}

type NamedContext = Context & { params: { name?: string } };

/** Absolute path of the :name config, or null after answering 400. */
function confParam(ctx: NamedContext): { name: string; path: string } | null {
  const name = ctx.params.name ?? "";
  const path = assetConfPath(name);
  if (path) return { name, path };
  fail(ctx, 400, "name: letters, digits, _ and - only (64 max)");
  return null;
}

/** Adds the API routes. Register before the static routes of mountWebApp. */
export function addConfigRoutes(router: Router): void {
  router.get(`${API}/state`, async (ctx) => {
    ctx.response.body = {
      imageDir: ASSET_DIRECTORY_PATH,
      confDir: ASSET_CONF_DIR,
      version: ASSET_CONF_VERSION,
      images: await listSheets(),
      configs: await readAssetConfFiles(),
    };
  });

  router.get(`${API}/image`, async (ctx) => {
    const rel = cleanRel(ctx.request.url.searchParams.get("path"));
    const path = `${ASSET_IMG_ABS}/${rel}`;
    if (!rel.toLowerCase().endsWith(".png") || !(await exists(path))) {
      return fail(ctx, 404, "image not found");
    }
    ctx.response.type = "image/png";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await Deno.readFile(path);
  });

  router.put(`${API}/configs/:name`, async (ctx) => {
    const conf = confParam(ctx);
    if (!conf) return;
    if (ctx.request.url.searchParams.has("new") && await exists(conf.path)) {
      return fail(ctx, 409, `${conf.name}.json already exists`);
    }
    let config: TypeAssetGroupConfig;
    try {
      config = JSON.parse(await ctx.request.body.text());
    } catch (e) {
      return fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    }
    const errors = validateAssetConf(conf.name, config);
    if (errors.length) return fail(ctx, 400, errors.join("; "));
    config.version = ASSET_CONF_VERSION;
    config.src = cleanRel(config.src);
    await Deno.mkdir(ASSET_CONF_ABS, { recursive: true });
    await Deno.writeTextFile(conf.path, formatAssetConf(config));
    ctx.response.body = { saved: conf.name };
  });

  router.delete(`${API}/configs/:name`, async (ctx) => {
    const conf = confParam(ctx);
    if (!conf) return;
    if (!(await exists(conf.path))) return fail(ctx, 404, `${conf.name}.json not found`);
    await Deno.remove(conf.path);
    ctx.response.body = { deleted: conf.name };
  });
}
