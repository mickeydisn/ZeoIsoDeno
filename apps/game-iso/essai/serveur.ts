/**
 * Light server for the browser trial of the 2D game (`city.ts`): the page, the assets and the
 * configs it reads. The map save routes answer "nothing saved" and write nothing, so a trial
 * never touches data/. Run from the root of the project.
 */
import { Application, type Context, Router, send } from "https://deno.land/x/oak/mod.ts";
import { serveStatic as gameIso } from "../web/serveIso.ts";
import { addBuildingRoutes } from "../../../libs/server/building/buildings.ts";
import { readMapConfigs } from "../../../libs/server/map/mapConfigs.ts";
import { configStoreRouter } from "../../../libs/server/config/index.ts";
import { assetConfigRouter } from "../../../libs/server/asset/assetConfigFiles.ts";
import { MAP_API } from "@iso-engine/world/api.ts";

export async function startServer(port: number, signal: AbortSignal): Promise<void> {
  const app = new Application();
  app.use(async (ctx: Context, next) => {
    ctx.response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
    ctx.response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
    await next();
  });

  const router = new Router();
  router.get(MAP_API.chunks, (ctx) => void (ctx.response.body = { success: true, chunks: [] }));
  router.get(MAP_API.deltas, (ctx) => void (ctx.response.body = { success: true, deltas: [] }));
  router.post(MAP_API.deltas, (ctx) => void (ctx.response.body = { success: true }));
  addBuildingRoutes(router);
  router.get("/generator-map/api/state", async (ctx) => void (ctx.response.body = { configs: await readMapConfigs() }));
  router.get("/img/(.*)", async (ctx) => {
    await send(ctx, ctx.request.url.pathname.slice(1), { root: Deno.cwd() });
  });
  router.get("/game-iso/(.*)", gameIso);
  for (const r of [configStoreRouter(), router, assetConfigRouter]) app.use(r.routes());

  await new Promise<void>((ready) => {
    app.addEventListener("listen", () => ready());
    app.listen({ hostname: "127.0.0.1", port, signal });
  });
}
