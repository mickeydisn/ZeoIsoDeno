/**
 * Serve the City Config Editor: /generator-city/* -> apps/generator-city/web/*
 * (TS bundled on request, shared css under /generator-city/lib/: see lib/server/webApp.ts),
 * plus the config files API of configFiles.ts.
 *
 * In webServer.ts:  app.use(toolsCityRouter.routes());
 * Alone:            deno run -A apps/generator-city/serve.ts  (port 8086)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const TOOLS_CITY_MOUNT = "/generator-city";

// API routes first: the static routes match every /generator-city/ path.
const app = defineWebApp(import.meta.url, { mount: TOOLS_CITY_MOUNT, port: 8086, routes: addConfigRoutes });
export const toolsCityRouter = app.router;

if (import.meta.main) await app.serve();
