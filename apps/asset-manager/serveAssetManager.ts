/**
 * Serve the Asset Manager: /asset-manager/* -> apps/asset-manager/web/*.
 *
 * Static files + TS bundling (lib/server/webApp.ts), plus the API of
 * configFiles.ts: the PNG sheets of img/asset-opti and their configs in
 * iso-config/asset-manager/.
 *
 * In webServer.ts:  app.use(assetManagerRouter.routes());
 * Alone:            deno run -A apps/asset-manager/serveAssetManager.ts  (port 8083)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const ASSET_MANAGER_MOUNT = "/asset-manager";

export const assetManagerRouter = new Router();
addConfigRoutes(assetManagerRouter);
mountWebApp(assetManagerRouter, {
  mount: ASSET_MANAGER_MOUNT,
  webDir: pathFrom(import.meta.url, "./web"),
});

if (import.meta.main) {
  await serveStandalone(assetManagerRouter, Number(Deno.env.get("PORT") ?? 8083), ASSET_MANAGER_MOUNT);
}
