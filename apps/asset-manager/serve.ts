/**
 * Serve the Asset Manager: /asset-manager/* -> apps/asset-manager/web/*.
 *
 * Static files + TS bundling (lib/server/webApp.ts), plus the API of
 * configFiles.ts: the PNG sheets of img/asset-opti and their configs in
 * iso-config/asset-manager/.
 *
 * In webServer.ts:  app.use(assetManagerRouter.routes());
 * Alone:            deno run -A apps/asset-manager/serve.ts  (port 8083)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addGameUseRoute } from "../../libs/server/asset/gameUse.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const ASSET_MANAGER_MOUNT = "/asset-manager";

// API routes first: the static routes match every /asset-manager/ path.
const app = defineWebApp(import.meta.url, {
  mount: ASSET_MANAGER_MOUNT,
  port: 8083,
  routes: (router) => {
    addGameUseRoute(router, `${ASSET_MANAGER_MOUNT}/api`);
    addConfigRoutes(router);
  },
});
export const assetManagerRouter = app.router;

if (import.meta.main) await app.serve();
