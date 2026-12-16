/**
 * Serve the Map Generator: /generator-map/* -> IsoGameAddon/generator-map/web/*
 * (TS bundled on request, shared css under /generator-map/lib/: see lib/server/webApp.ts),
 * plus the config files API of configFiles.ts.
 *
 * In webServer.ts:  app.use(mapGeneratorRouter.routes());
 * Alone:            deno run -A IsoGameAddon/generator-map/serveMapGenerator.ts  (port 8088)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../lib/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const MAP_GENERATOR_MOUNT = "/generator-map";

export const mapGeneratorRouter = new Router();
// Config files API first: the static routes match every /generator-map/ path.
addConfigRoutes(mapGeneratorRouter);
mountWebApp(mapGeneratorRouter, { mount: MAP_GENERATOR_MOUNT, webDir: pathFrom(import.meta.url, "./web") });

if (import.meta.main) {
  await serveStandalone(mapGeneratorRouter, Number(Deno.env.get("PORT") ?? 8088), MAP_GENERATOR_MOUNT);
}
