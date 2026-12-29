/**
 * Serve the Demo Quarter: /demo-quarter/* -> apps/demo-quarter/web/* (TS bundled on request), plus the
 * buildings' routes (libs/server/building/buildings.ts).
 *
 * In webServer.ts:  app.use(demoQuarterRouter.routes());
 * Alone, on a phone of the same wifi:  deno task demo  (port 8095; PORT overrides it), see phone.ts
 */
import { addBuildingRoutes } from "../../libs/server/building/buildings.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";
import { servePhone } from "./phone.ts";

export const DEMO_QUARTER_MOUNT = "/demo-quarter";

// API routes first: the static routes match every /demo-quarter/ path.
const app = defineWebApp(import.meta.url, {
  mount: DEMO_QUARTER_MOUNT,
  port: 8095,
  routes: (router) => addBuildingRoutes(router),
});
export const demoQuarterRouter = app.router;

if (import.meta.main) await servePhone(Number(Deno.env.get("PORT") ?? 8095));
