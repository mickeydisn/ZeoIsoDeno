/**
 * Serve the World app: /game-world/* -> apps/game-world/web/*
 * (TS bundled on request, shared css under /game-world/lib/: see lib/server/webApp.ts),
 * plus the saved worlds API of worldFiles.ts.
 *
 * In webServer.ts:  app.use(worldRouter.routes());
 * Alone:            deno run -A apps/game-world/serve.ts  (port 8089)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addWorldRoutes } from "../../libs/server/world/worldFiles.ts";

export const WORLD_MOUNT = "/game-world";

// API routes first: the static routes match every /game-world/ path.
const app = defineWebApp(import.meta.url, { mount: WORLD_MOUNT, port: 8089, routes: addWorldRoutes });
export const worldRouter = app.router;

if (import.meta.main) await app.serve();
