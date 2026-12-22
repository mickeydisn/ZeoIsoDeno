/**
 * Light server for the browser trial of the 2D page: the game, its configs and the city editor.
 * deno run -A --no-lock --config "<worktree>/deno.json" serveur.ts "<worktree>" <port>
 * The game saves in <worktree>/data as it is played: after a trial, `git checkout data` there.
 */
import { toFileUrl } from "jsr:@std/path@1";
const [root, port = "8105"] = Deno.args;
Deno.chdir(root);
const mod = (p: string) => import(toFileUrl(`${root}/${p}`).href);
const { Application, Router, send } = await import("https://deno.land/x/oak/mod.ts");
const { serveStatic } = await mod("apps/game-iso/web/serveIso.ts");
const { configStoreRouter } = await mod("libs/server/config/index.ts");
const { assetConfigRouter } = await mod("libs/server/asset/assetConfigFiles.ts");
const { mapRouter } = await mod("libs/server/world/mapRouter.ts");
const { createUserRouter } = await mod("libs/server/world/userRouter.ts");
const { serverDataBase } = await mod("libs/server/world/serverDatabase.ts");
const userRouter = createUserRouter(serverDataBase, "trial-user");
const { buildingConfigRouter } = await mod("apps/building-config/serve.ts");
const { toolsCityRouter } = await mod("apps/generator-city/serve.ts");
const { mapGeneratorRouter } = await mod("apps/generator-map/serve.ts");

const pages = new Router();
pages.get("/favicon.ico", (ctx: any) => {
  ctx.response.status = 204;
});
// the menu of the site asks who the main server is: nobody here (204, as a standalone app answers)
pages.get("/apps/:file", (ctx: any) => {
  ctx.response.status = 204;
});
pages.get("/img/(.*)", async (ctx: any) => {
  await send(ctx, ctx.request.url.pathname.slice(1), { root: Deno.cwd() });
});
pages.get("/game-iso/(.*)", serveStatic);

const app = new Application();
app.use(async (ctx: any, next: any) => {
  ctx.response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  ctx.response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  await next();
});
for (const r of [configStoreRouter(), assetConfigRouter, mapRouter, userRouter, pages, buildingConfigRouter, toolsCityRouter, mapGeneratorRouter]) {
  app.use(r.routes());
}
app.addEventListener("listen", () => console.log(`PRET http://localhost:${port}/game-iso/indexIso.html`));
await app.listen({ hostname: "127.0.0.1", port: Number(port) });
