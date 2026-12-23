/**
 * Server of the trial of the interface (web/menu-trial.html): the page, its pictures and the rules, read only.
 *   deno run -A --no-lock --no-check apps/game-iso2/essai/menuServer.ts [port]     (from the root; 8129 by default)
 */
import { Application, Router, send } from "https://deno.land/x/oak/mod.ts";
import { defineWebApp } from "../../../libs/server/webApp.ts";
import { readMapConfigs } from "../../../libs/server/map/mapConfigs.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const port = Number(Deno.args[0] ?? 8129), app = new Application(), router = new Router();
router.get("/game-rules/api/state", async (ctx) => void (ctx.response.body = { game: await readGameText() }));
router.get("/generator-map/api/state", async (ctx) => void (ctx.response.body = { configs: await readMapConfigs() }));
router.get("/img/(.*)", async (ctx) => {
  const path = ctx.request.url.pathname.slice(1), baked = `${Deno.env.get("BAKED") ?? "."}/${path.split("/").at(-1)}`;
  // the sheets of the later ages are not in the repository yet: BAKED=<folder> holds those of the trial
  if (path.includes("/voxel-single/") && Deno.env.has("BAKED") && await Deno.stat(baked).then(() => true, () => false)) return void (ctx.response.type = "png", ctx.response.body = await Deno.readFile(baked));
  await send(ctx, path, { root: Deno.cwd() });
});
app.use(router.routes());
app.use(defineWebApp(new URL("../serve.ts", import.meta.url).href, { mount: "/game-iso2", port }).router.routes());
app.addEventListener("listen", () => console.log(`http://localhost:${port}/game-iso2/menu-trial.html`));
await app.listen({ hostname: "127.0.0.1", port });
