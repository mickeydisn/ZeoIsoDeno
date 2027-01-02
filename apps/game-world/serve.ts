/**
 * Serve the World viewer: /game-world/* -> apps/game-world/web/*.
 *
 * In webServer.ts:  app.use(worldRouter.routes());
 * Alone:            deno run -A apps/game-world/serve.ts  (port 8089)
 *
 * The saves of the games live in the browser, per address: open it on the main server
 * (`deno task start`), the same origin as the games.
 */
import { worldRoutes } from "../../libs/server/play/testWorlds.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";

export const WORLD_MOUNT = "/game-world";

const app = defineWebApp(import.meta.url, {
  mount: WORLD_MOUNT,
  port: 8089,
  routes: (router) => worldRoutes(router, `${WORLD_MOUNT}/api/worlds`),
});
export const worldRouter = app.router;

if (import.meta.main) await app.serve();
