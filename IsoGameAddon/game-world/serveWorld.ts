/**
 * Serve the World app: /game-world/* -> IsoGameAddon/game-world/web/*
 * (TS bundled on request, shared css under /game-world/lib/: see lib/server/webApp.ts),
 * plus the saved worlds API of worldFiles.ts.
 *
 * In webServer.ts:  app.use(worldRouter.routes());
 * Alone:            deno run -A IsoGameAddon/game-world/serveWorld.ts  (port 8089)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../lib/server/webApp.ts";
import { addWorldRoutes } from "./worldFiles.ts";

export const WORLD_MOUNT = "/game-world";

export const worldRouter = new Router();
// Worlds API first: the static routes match every /game-world/ path.
addWorldRoutes(worldRouter);
mountWebApp(worldRouter, { mount: WORLD_MOUNT, webDir: pathFrom(import.meta.url, "./web") });

if (import.meta.main) {
  await serveStandalone(worldRouter, Number(Deno.env.get("PORT") ?? 8089), WORLD_MOUNT);
}
