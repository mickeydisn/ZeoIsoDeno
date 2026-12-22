/**
 * Routes an app adds to draw assets in its page (libs/web/asset/assetStack.ts):
 *
 *   GET <api>/image?path=<src>  -> a PNG of the asset folder (img/asset-opti)
 *   GET <api>/assets            -> { labels: AssetLabelInfo[] }, every label of the stored Asset Manager configs
 *
 * Each app serves them under its own mount, so it also works when it runs alone.
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { cleanRel } from "@iso-engine/core/path.ts";
import { assetLabelIndex } from "@iso-engine/asset/assetLabel.ts";
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import type { ConfigStore } from "../config/store.ts";
import { ASSET_IMG_ABS } from "./assetConfigFiles.ts";
import { exists, fail } from "../files.ts";

/** GET `<api>/image?path=<src>`: a PNG sheet of the asset folder. */
export function addAssetImageRoute(router: Router, api: string): void {
  router.get(`${api}/image`, async (ctx) => {
    const rel = cleanRel(ctx.request.url.searchParams.get("path"));
    const path = `${ASSET_IMG_ABS}/${rel}`;
    if (!rel.toLowerCase().endsWith(".png") || !(await exists(path))) return fail(ctx, 404, "image not found");
    ctx.response.type = "image/png";
    ctx.response.headers.set("Cache-Control", "no-cache");
    ctx.response.body = await Deno.readFile(path);
  });
}

/** GET `<api>/assets`: the label index of the asset configs, and `<api>/image` to draw them. */
export function addAssetRoutes(router: Router, api: string, store: ConfigStore): void {
  router.get(`${api}/assets`, async (ctx) => {
    const { entries } = await store.readAll("asset-manager");
    ctx.response.body = { labels: assetLabelIndex(entries.map((e) => e.value as TypeAssetGroupConfig)) };
  });
  addAssetImageRoute(router, api);
}
