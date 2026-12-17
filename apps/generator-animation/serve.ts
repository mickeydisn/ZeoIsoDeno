/**
 * Serve the Animation Variants app: /generator-animation/* -> apps/generator-animation/web/*
 * (TS bundled on request, shared css under /generator-animation/lib/: see lib/server/webApp.ts),
 * plus the API of configFiles.ts.
 *
 * In webServer.ts:  app.use(animGeneratorRouter.routes());
 * Alone:            deno run -A apps/generator-animation/serve.ts  (port 8090)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const ANIM_GENERATOR_MOUNT = "/generator-animation";

// API routes first: the static routes match every /generator-animation/ path.
const app = defineWebApp(import.meta.url, { mount: ANIM_GENERATOR_MOUNT, port: 8090, routes: addConfigRoutes });
export const animGeneratorRouter = app.router;

if (import.meta.main) await app.serve();
