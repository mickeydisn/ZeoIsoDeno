/**
 * Serve the Building Config Editor: /generator-building/* -> IsoGameAddon/generator-building/web/*
 * (TS bundled on request, shared css under /generator-building/lib/: see lib/server/webApp.ts),
 * plus the config files API of configFiles.ts.
 *
 * In webServer.ts:  app.use(buildingRouter.routes());
 * Alone:            deno run -A IsoGameAddon/generator-building/serveBuilding.ts  (port 8083)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../lib/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const BUILDING_MOUNT = "/generator-building";

/** Routes for the building editor: /generator-building and /generator-building/*. */
export const buildingRouter = new Router();
// Config files API first: the static routes match every /generator-building/ path.
addConfigRoutes(buildingRouter);
mountWebApp(buildingRouter, { mount: BUILDING_MOUNT, webDir: pathFrom(import.meta.url, "./web") });

if (import.meta.main) {
  await serveStandalone(buildingRouter, Number(Deno.env.get("PORT") ?? 8083), BUILDING_MOUNT);
}
