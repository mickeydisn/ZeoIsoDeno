/**
 * Serve the City Config Editor: /tools-city/* -> IsoGameAddon/tools-city/web/*
 * (TS bundled on request, shared css under /tools-city/core/: see core/server/webApp.ts),
 * plus the config files API of configFiles.ts.
 *
 * In webServer.ts:  app.use(toolsCityRouter.routes());
 * Alone:            deno run -A IsoGameAddon/tools-city/serveToolsCity.ts  (port 8086)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../core/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const TOOLS_CITY_MOUNT = "/tools-city";

export const toolsCityRouter = new Router();
// Config files API first: the static routes match every /tools-city/ path.
addConfigRoutes(toolsCityRouter);
mountWebApp(toolsCityRouter, { mount: TOOLS_CITY_MOUNT, webDir: pathFrom(import.meta.url, "./web") });

if (import.meta.main) {
  await serveStandalone(toolsCityRouter, Number(Deno.env.get("PORT") ?? 8086), TOOLS_CITY_MOUNT);
}
