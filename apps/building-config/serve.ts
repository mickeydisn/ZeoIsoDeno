/**
 * Serve Building Config: /building-config/* -> apps/building-config/web/* (TS bundled on request, shared css under
 * /building-config/lib/: libs/server/webApp.ts), plus the buildings' routes (libs/server/building/buildings.ts).
 *
 * In webServer.ts:  app.use(buildingConfigRouter.routes());
 * Alone:            deno run -A apps/building-config/serve.ts  (port 8090)
 */
import { addBuildingRoutes } from "../../libs/server/building/buildings.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";

export const BUILDING_CONFIG_MOUNT = "/building-config";

// API routes first: the static routes match every /building-config/ path.
const app = defineWebApp(import.meta.url, { mount: BUILDING_CONFIG_MOUNT, port: 8090, routes: (router) => addBuildingRoutes(router) });
export const buildingConfigRouter = app.router;

if (import.meta.main) await app.serve();
