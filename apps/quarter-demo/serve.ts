/**
 * Serve the Quarter Demo: /quarter-demo/* -> apps/quarter-demo/web/* (TS bundled on request), plus the
 * buildings' routes (libs/server/building/buildings.ts).
 *
 * In webServer.ts:  app.use(quarterDemoRouter.routes());
 * Alone, on a phone of the same wifi:  deno task demo  (port 8095; PORT overrides it), see phone.ts
 */
import { addBuildingRoutes } from "../../libs/server/building/buildings.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";
import { servePhone } from "./phone.ts";

export const QUARTER_DEMO_MOUNT = "/quarter-demo";

// API routes first: the static routes match every /quarter-demo/ path.
const app = defineWebApp(import.meta.url, {
  mount: QUARTER_DEMO_MOUNT,
  port: 8095,
  routes: (router) => addBuildingRoutes(router),
});
export const quarterDemoRouter = app.router;

if (import.meta.main) await servePhone(Number(Deno.env.get("PORT") ?? 8095));
