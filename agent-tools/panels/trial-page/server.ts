/**
 * Server of the trial of the interface (agent-tools/panels/trial-page/menu-trial.html): the page, its pictures and the rules, read only.
 *   deno run -A --no-lock --no-check agent-tools/panels/trial-page/server.ts [port]     (from the root; 8129 by default)
 */
import { Application, Router, send } from "https://deno.land/x/oak/mod.ts";
import { defineWebApp, pathFrom } from "../../../libs/server/webApp.ts";
import { serveBundle } from "../../../libs/server/bundle.ts";
import { ASSET_CONFIG_URL } from "../../../libs/engine/config/paths.ts";
import { readAssetConfFiles } from "../../../libs/server/asset/assetConfigFiles.ts";
import { readBuildings } from "../../../libs/server/building/buildings.ts";
import { readMapConfigs } from "../../../libs/server/map/mapConfigs.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const port = Number(Deno.args[0] ?? 8129), app = new Application(), router = new Router();
router.get("/game-rules/api/state", async (ctx) => void (ctx.response.body = { game: await readGameText() }));
router.get("/building-config/api/buildings", async (ctx) => void (ctx.response.body = Object.values((await readBuildings()).configs)));
router.get("/generator-map/api/state", async (ctx) => void (ctx.response.body = { configs: await readMapConfigs() }));
// the list of the sheets, with those of BAKED
router.get(ASSET_CONFIG_URL, async (ctx) => {
  const list: { group: string }[] = (await readAssetConfFiles()).map((f) => f.config), baked = Deno.env.get("BAKED");
  if (baked) for await (const e of Deno.readDir(baked)) list.push({ group: e.name.replace(/\.png$/, "") });
  ctx.response.body = list;
});
router.get("/img/(.*)", async (ctx) => {
  const path = ctx.request.url.pathname.slice(1), baked = `${Deno.env.get("BAKED") ?? "."}/${path.split("/").at(-1)}`;
  // the sheets of the later ages are not in the repository yet: BAKED=<folder> holds those of the trial
  if (path.includes("/voxel-single/") && Deno.env.has("BAKED") && await Deno.stat(baked).then(() => true, () => false)) return void (ctx.response.type = "png", ctx.response.body = await Deno.readFile(baked));
  await send(ctx, path, { root: Deno.cwd() });
});
router.get("/trial-saves/:name", (ctx) => send(ctx, `${ctx.params.name}.json`, { root: `${Deno.cwd()}/iso-saves/iso2` }));
// the trial page and its scripts live here, not in the web folder of the game
router.get("/game-iso2/menu-trial.html", (ctx) => send(ctx, "menu-trial.html", { root: pathFrom(import.meta.url, "./") }));
router.get("/game-iso2/trial/:file", async (ctx) => await serveBundle(ctx, pathFrom(import.meta.url, `./${ctx.params.file}`)));
app.use(router.routes());
app.use(defineWebApp(new URL("../../../apps/game-iso2/serve.ts", import.meta.url).href, { mount: "/game-iso2", port }).router.routes());
app.addEventListener("listen", () => console.log(`http://localhost:${port}/game-iso2/menu-trial.html`));
await app.listen({ hostname: "127.0.0.1", port });
