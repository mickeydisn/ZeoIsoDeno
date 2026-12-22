/**
 * Asset Manager API: the PNG sheets of ASSET_DIRECTORY_PATH and their configs
 * in iso-config/asset-manager/ (one <group>.json per sheet). An animation folder
 * (every PNG in it is anim-<n>.png: the Row Composer's export of an animation
 * group) is one item, with its files: its config reads the folder.
 *
 *   GET    /asset-manager/api/state                  -> { imageDir, confDir, images, configs }
 *   GET    /asset-manager/api/image?path=            -> a PNG of the asset folder
 *   PUT    /asset-manager/api/configs/:name          -> save (validated, then formatted)
 *   PUT    /asset-manager/api/configs/:name?new=1    -> same, 409 if the file exists
 *   DELETE /asset-manager/api/configs/:name          -> delete the file
 *
 * Saves and deletes go through the config store (lib/server/config), which
 * tells every app listening (GET /api/config/events).
 *
 * File reading, validation and formatting: libs/server/asset/assetConfigFiles.ts
 * (shared with the game's GET /api/asset-config).
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import {
  ASSET_CONF_DIR,
  ASSET_CONF_VERSION,
  ASSET_DIRECTORY_PATH,
} from "@iso-engine/config/paths.ts";
import {
  ASSET_IMG_ABS,
  assetConfPath,
  readAssetConfFiles,
} from "../../libs/server/asset/assetConfigFiles.ts";
import { configStore } from "../../libs/server/config/index.ts";
import { answerStoreError, writerOf } from "../../libs/server/config/http.ts";
import { exists, fail, readPngSize } from "../../libs/server/files.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import type { DrawingDomain } from "@iso-engine/generator/building/assets/usage.ts";
import { renameAssetLabel } from "@iso-engine/generator/building/assets/rename.ts";
import { animFileIndex, isAnimFolder } from "@iso-engine/asset/animFolder.ts";
import type { SheetInfo } from "@iso-engine/asset/manager/types.ts";
import { removeAssetConfig, writeAssetConfig } from "../../libs/server/assetWrites.ts";

export const API = "/asset-manager/api";

/** Width and height from the PNG header, 0 x 0 if the file is not a PNG. */
const pngSize = async (path: string) =>
  (await readPngSize(path)) ?? { width: 0, height: 0 };

/**
 * Every PNG under the asset folder, recursively, sorted by path. An
 * animation folder is one item (its files in `files`), not one per PNG.
 */
export async function listSheets(
  dir = ASSET_IMG_ABS,
  prefix = "",
): Promise<SheetInfo[]> {
  const sheets: SheetInfo[] = [];
  const pngs: SheetInfo[] = [];
  for await (const e of Deno.readDir(dir)) {
    if (e.name.startsWith(".")) continue;
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory) {
      sheets.push(...await listSheets(`${dir}/${e.name}`, rel));
    } else if (e.isFile && e.name.toLowerCase().endsWith(".png")) {
      pngs.push({ path: rel, ...await pngSize(`${dir}/${e.name}`) });
    }
  }
  const names = pngs.map((p) => p.path.slice(p.path.lastIndexOf("/") + 1));
  if (prefix && isAnimFolder(names)) {
    const files = pngs
      .map((p, i) => ({ name: names[i], width: p.width, height: p.height }))
      .sort((a, b) => animFileIndex(a.name) - animFileIndex(b.name));
    sheets.push({
      path: prefix,
      width: Math.max(...files.map((f) => f.width)),
      height: Math.max(...files.map((f) => f.height)),
      files,
    });
  } else sheets.push(...pngs);
  return sheets.sort((a, b) => a.path.localeCompare(b.path));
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

  // Saves go through the config store: checked and formatted there, and every app hears the change.
  router.put(`${API}/configs/:name`, async (ctx) => {
    const conf = confParam(ctx);
    if (!conf) return;
    let config: unknown;
    try {
      config = JSON.parse(await ctx.request.body.text());
    } catch (e) {
      return fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    }
    try {
      await writeAssetConfig("asset-manager", conf.name, config, {
        create: ctx.request.url.searchParams.has("new"),
        by: writerOf(ctx),
      });
      ctx.response.body = { saved: conf.name };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  // A label renamed here, in the buildings too: one store write per building that draws it.
  router.post(`${API}/rename-label`, async (ctx) => {
    let body: { from?: unknown; to?: unknown };
    try {
      body = await ctx.request.body.json();
    } catch (e) {
      return fail(ctx, 400, `invalid JSON: ${(e as Error).message}`);
    }
    const from = typeof body.from === "string" ? body.from.trim() : "";
    const to = typeof body.to === "string" ? body.to.trim() : "";
    if (!from || !to) return fail(ctx, 400, "from and to: two labels");
    try {
      ctx.response.body = await renameLabelInBuildings(from, to, writerOf(ctx));
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });

  router.delete(`${API}/configs/:name`, async (ctx) => {
    const conf = confParam(ctx);
    if (!conf) return;
    try {
      await removeAssetConfig("asset-manager", conf.name, {
        by: writerOf(ctx),
      });
      ctx.response.body = { deleted: conf.name };
    } catch (error) {
      answerStoreError(ctx, error);
    }
  });
}

/** Renames asset label `from` to `to` in every 2D kit and building that draws it; what changed, with its asset count. */
export async function renameLabelInBuildings(
  from: string,
  to: string,
  by?: string,
  store = configStore,
): Promise<{ changed: { domain: DrawingDomain; name: string; count: number }[] }> {
  const changed: { domain: DrawingDomain; name: string; count: number }[] = [];
  for (const domain of ["asset-building-kit", "building-config"] as const) {
    for (const e of (await store.readAll(domain)).entries) {
      const { config, count } = renameAssetLabel(e.value, from, to);
      if (!count) continue;
      await store.write(domain, e.name, config, { expect: e.rev, by });
      changed.push({ domain, name: e.name, count });
    }
  }
  return { changed };
}
