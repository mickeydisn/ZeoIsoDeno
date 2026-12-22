/**
 * Serve 2D Building Kits: /asset-building-kit/* -> apps/asset-building-kit/web/* (TS bundled on request, shared css under
 * /asset-building-kit/lib/: libs/server/webApp.ts), plus the buildings' routes (libs/server/building/buildings.ts).
 *
 * In webServer.ts:  app.use(buildingKitRouter.routes());
 * Alone:            deno run -A apps/asset-building-kit/serve.ts  (port 8096)
 */
import { addBuildingRoutes } from "../../libs/server/building/buildings.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";

export const BUILDING_KIT_MOUNT = "/asset-building-kit";

// API routes first: the static routes match every /asset-building-kit/ path.
const app = defineWebApp(import.meta.url, { mount: BUILDING_KIT_MOUNT, port: 8096, routes: (router) => addBuildingRoutes(router) });
export const buildingKitRouter = app.router;

if (import.meta.main) await app.serve();
