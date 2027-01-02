/**
 * Serve the Building Graph: /generator-building-graph/* -> apps/generator-building-graph/web/*
 * (TS bundled on request, shared css under /generator-building-graph/lib/: see lib/server/webApp.ts),
 * plus the config files API of configFiles.ts.
 *
 * In webServer.ts:  app.use(buildingGraphRouter.routes());
 * Alone:            deno run -A apps/generator-building-graph/serve.ts  (port 8084)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const GRAPH_MOUNT = "/generator-building-graph";

// API routes first: the static routes match every /generator-building-graph/ path.
const app = defineWebApp(import.meta.url, { mount: GRAPH_MOUNT, port: 8084, routes: addConfigRoutes });
export const buildingGraphRouter = app.router;

if (import.meta.main) await app.serve();
