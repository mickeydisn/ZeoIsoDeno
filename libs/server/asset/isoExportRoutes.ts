/**
 * The routes of the "Export as 2D IsoAsset" panel (libs/web/exportPanel.ts): what the last export left on disk.
 *
 *   GET <api>/image?path=          -> a PNG of img/asset-opti (also when the app runs alone)
 *   GET <api>/export-config/:name  -> the Asset Manager config of a group, 404 when not exported
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import { exists, fail } from "../files.ts";
import { nameParam } from "../config/http.ts";
import { configStore } from "../config/index.ts";
import { ASSET_IMG_ABS } from "./assetConfigFiles.ts";

export function addIsoExportRoutes(router: Router, api: string): void {
  router.get(`${api}/image`, async (ctx) => {
    const rel = cleanRel(ctx.request.url.searchParams.get("path"));
    const path = `${ASSET_IMG_ABS}/${rel}`;
    if (!rel.toLowerCase().endsWith(".png") || !(await exists(path))) return fail(ctx, 404, "image not found");
    ctx.response.type = "image/png";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await Deno.readFile(path);
  });

  router.get(`${api}/export-config/:name`, async (ctx) => {
    const name = nameParam(ctx);
    if (!name) return;
    const read = await configStore.read("asset-manager", name).catch(() => null);
    if (!read) return fail(ctx, 404, "not exported");
    ctx.response.type = "application/json";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = JSON.stringify(read.value);
  });
}
