/**
 * Serve the Map Generator: /generator-map/* -> apps/generator-map/web/*
 * (TS bundled on request, shared css under /generator-map/lib/: see lib/server/webApp.ts),
 * plus the config files API of configFiles.ts.
 *
 * In webServer.ts:  app.use(mapGeneratorRouter.routes());
 * Alone:            deno run -A apps/generator-map/serve.ts  (port 8088)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const MAP_GENERATOR_MOUNT = "/generator-map";

// API routes first: the static routes match every /generator-map/ path.
const app = defineWebApp(import.meta.url, { mount: MAP_GENERATOR_MOUNT, port: 8088, routes: addConfigRoutes });
export const mapGeneratorRouter = app.router;

if (import.meta.main) await app.serve();
