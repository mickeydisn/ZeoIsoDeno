/**
 * Serve Iso game 2: /game-iso2/* -> apps/game-iso2/web/* (TS bundled on request).
 *
 * In webServer.ts:  app.use(gameIso2Router.routes());
 * Alone:            deno run -A apps/game-iso2/serve.ts  (port 8099; the map API
 *                   and the configs come from the main server)
 *
 * The game has its own saved world (data/world_data/iso2.db), made here when the
 * page is first asked for: it never writes on the map of apps/game-iso.
 */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";
import { createWorld } from "../../libs/server/world/worldFiles.ts";

export const GAME_ISO2_MOUNT = "/game-iso2";
/** Saved world of the game; the page asks for it in its worker's URL (web/js/main.ts). */
export const GAME_ISO2_WORLD = "iso2";

let world: Promise<unknown> | null = null;

/** Makes the world once; "it already exists" is the normal answer and is ignored. */
function ensureWorld(): Promise<unknown> {
  world ??= createWorld(GAME_ISO2_WORLD, "default", "The map of Iso game 2")
    .catch((error) => {
      world = null; // try again at the next request
      console.error("game-iso2: its world could not be made", error);
    });
  return world;
}

function addRoutes(router: Router): void {
  // Before the static route: the world exists when the page asks for its chunks.
  router.get(`${GAME_ISO2_MOUNT}/(.*)`, async (_ctx, next) => {
    await ensureWorld();
    await next();
  });
}

const app = defineWebApp(import.meta.url, { mount: GAME_ISO2_MOUNT, port: 8099, routes: addRoutes });
export const gameIso2Router = app.router;

if (import.meta.main) await app.serve();
