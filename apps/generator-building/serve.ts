/**
 * Serve the Building Config Editor: /generator-building/* -> apps/generator-building/web/*
 * (TS bundled on request, shared css under /generator-building/lib/: see lib/server/webApp.ts),
 * plus the config files API of configFiles.ts.
 *
 * In webServer.ts:  app.use(buildingRouter.routes());
 * Alone:            deno run -A apps/generator-building/serve.ts  (port 8084)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const BUILDING_MOUNT = "/generator-building";

// API routes first: the static routes match every /generator-building/ path.
const app = defineWebApp(import.meta.url, { mount: BUILDING_MOUNT, port: 8084, routes: addConfigRoutes });
export const buildingRouter = app.router;

if (import.meta.main) await app.serve();
