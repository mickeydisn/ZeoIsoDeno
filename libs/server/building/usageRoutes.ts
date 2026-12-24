/**
 * Who draws each asset label (@iso-engine/generator/building/assets/usage.ts):
 *
 *   GET /api/config/usage                      -> { labels: { <label>: [AssetUse] } }  every label a 2D kit or a building draws
 *   GET /api/config/usage/asset-manager/:name  -> { name, labels: { <label>: [AssetUse] } }  (each label of it)
 */
import type { Context, Router } from "https://deno.land/x/oak/mod.ts";
import { CONFIG_API } from "@iso-engine/config/types.ts";
import { assetConfigUsage, assetUsage } from "@iso-engine/generator/building/assets/usage.ts";
import { answerError } from "../config/routes.ts";
import type { ConfigStore } from "../config/store.ts";
import { fail } from "../files.ts";

export function addUsageRoutes(router: Router, store: ConfigStore): void {
  // What draws the pictures: the 2D kits and the tiles buildings draw themselves.
  const drawing = async () => [...(await store.readAll("asset-building-kit")).entries, ...(await store.readAll("building-config")).entries];
  router.get(`${CONFIG_API}/usage`, async (ctx) => {
    try {
      ctx.response.body = { labels: Object.fromEntries(assetUsage(await drawing())) };
    } catch (error) {
      answerError(ctx, error);
    }
  });
  router.get(`${CONFIG_API}/usage/asset-manager/:name`, async (ctx) => {
    const name = (ctx as Context & { params: { name?: string } }).params.name ?? "";
    try {
      const entry = await store.read("asset-manager", name);
      if (!entry) return fail(ctx, 404, `asset-manager/${name} not found`);
      ctx.response.body = { name, labels: assetConfigUsage(entry.value, await drawing()) };
    } catch (error) {
      answerError(ctx, error);
    }
  });
}
