/**
 * Serve the Animation Variants app: /generator-annimation/* -> IsoGameAddon/generator-annimation/web/*
 * (TS bundled on request, shared css under /generator-annimation/lib/: see lib/server/webApp.ts),
 * plus the API of configFiles.ts.
 *
 * In webServer.ts:  app.use(animGeneratorRouter.routes());
 * Alone:            deno run -A IsoGameAddon/generator-annimation/serveAnimGenerator.ts  (port 8090)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../lib/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const ANIM_GENERATOR_MOUNT = "/generator-annimation";

export const animGeneratorRouter = new Router();
// API first: the static routes match every /generator-annimation/ path.
addConfigRoutes(animGeneratorRouter);
mountWebApp(animGeneratorRouter, { mount: ANIM_GENERATOR_MOUNT, webDir: pathFrom(import.meta.url, "./web") });

if (import.meta.main) {
  await serveStandalone(animGeneratorRouter, Number(Deno.env.get("PORT") ?? 8090), ANIM_GENERATOR_MOUNT);
}
