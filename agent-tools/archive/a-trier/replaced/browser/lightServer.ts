// Replaced on 2026-12-30 by browser-trials/serveur.ts (startServer).
/**
 * Light server for the browser trial of the 2D game (`city.ts`): the page, the assets and the
 * configs it reads. Run from the root of the project.
 */
import { Application, type Context, Router, send } from "https://deno.land/x/oak/mod.ts";
import { gameIso2Router } from "../../../../../apps/game-iso2/serve.ts";
import { addBuildingRoutes } from "../../../../../libs/server/building/buildings.ts";
import { readMapConfigs } from "../../../../../libs/server/map/mapConfigs.ts";
import { configStoreRouter } from "../../../../../libs/server/config/index.ts";
import { assetConfigRouter } from "../../../../../libs/server/asset/assetConfigFiles.ts";

export async function startServer(port: number, signal: AbortSignal): Promise<void> {
  const app = new Application();
  app.use(async (ctx: Context, next) => {
    ctx.response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
    ctx.response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
    await next();
  });

  const router = new Router();
  addBuildingRoutes(router);
  router.get("/generator-map/api/state", async (ctx) => void (ctx.response.body = { configs: await readMapConfigs() }));
  router.get("/img/(.*)", async (ctx) => {
    await send(ctx, ctx.request.url.pathname.slice(1), { root: Deno.cwd() });
  });
  app.use(gameIso2Router.routes());
  for (const r of [configStoreRouter(), router, assetConfigRouter]) app.use(r.routes());

  await new Promise<void>((ready) => {
    app.addEventListener("listen", () => ready());
    app.listen({ hostname: "127.0.0.1", port, signal });
  });
}
