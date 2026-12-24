/**
 * Serve the World viewer: /game-world/* -> apps/game-world/web/*, plus the saved worlds API of
 * libs/server/world/worldFiles.ts. The viewer only reads; the games use the other routes of that API.
 *
 * In webServer.ts:  app.use(worldRouter.routes());
 * Alone:            deno run -A apps/game-world/serve.ts  (port 8089)
 *
 * The saves of the games live in the browser, per address: open it on the main server
 * (`deno task start`), the same origin as the games.
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addWorldRoutes } from "../../libs/server/world/worldFiles.ts";

export const WORLD_MOUNT = "/game-world";

// API routes first: the static routes match every /game-world/ path.
const app = defineWebApp(import.meta.url, { mount: WORLD_MOUNT, port: 8089, routes: addWorldRoutes });
export const worldRouter = app.router;

if (import.meta.main) await app.serve();
