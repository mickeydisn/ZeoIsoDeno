/**
 * Serve the Building Asset Editor: /generator-building-asset/* -> apps/generator-building-asset/web/*
 * (TS bundled on request, shared css under /generator-building-asset/lib/: see lib/server/webApp.ts),
 * plus the API of configFiles.ts (the drawing of the building configs' tiles, the asset labels).
 *
 * In webServer.ts:  app.use(buildingAssetRouter.routes());
 * Alone:            deno run -A apps/generator-building-asset/serve.ts  (port 8090)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const BUILDING_ASSET_MOUNT = "/generator-building-asset";

// API routes first: the static routes match every /generator-building-asset/ path.
const app = defineWebApp(import.meta.url, {
  mount: BUILDING_ASSET_MOUNT,
  port: 8090,
  routes: (router) => addConfigRoutes(router),
});
export const buildingAssetRouter = app.router;

if (import.meta.main) await app.serve();
