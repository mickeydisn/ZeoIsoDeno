/**
 * Serve the City Config Editor: /generator-city/* -> apps/generator-city/web/*
 * (TS bundled on request, shared css under /generator-city/lib/: see lib/server/webApp.ts),
 * plus the config files API of configFiles.ts.
 *
 * In webServer.ts:  app.use(toolsCityRouter.routes());
 * Alone:            deno run -A apps/generator-city/serveToolsCity.ts  (port 8086)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const TOOLS_CITY_MOUNT = "/generator-city";

export const toolsCityRouter = new Router();
// Config files API first: the static routes match every /generator-city/ path.
addConfigRoutes(toolsCityRouter);
mountWebApp(toolsCityRouter, { mount: TOOLS_CITY_MOUNT, webDir: pathFrom(import.meta.url, "./web") });

if (import.meta.main) {
  await serveStandalone(toolsCityRouter, Number(Deno.env.get("PORT") ?? 8086), TOOLS_CITY_MOUNT);
}
