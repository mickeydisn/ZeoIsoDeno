/**
 * Light server for the browser trial of the game: the 3D world, its models and the game rules.
 * deno run -A --config "<worktree>/deno.json" serveur.ts "<worktree>" <port>
 * Like the refonte's own tool, it adds `globalThis.__w3d` (the Scene3D) and `globalThis.__jeu` (the GameView)
 * to main.ts as it is served, so the trial script can look inside. The game code is not changed.
 */
import { toFileUrl } from "jsr:@std/path@1";
const [root, port = "8160"] = Deno.args;
Deno.chdir(root);
const mod = (p: string) => import(toFileUrl(`${root}/${p}`).href);
const { Application, Router } = await import("https://deno.land/x/oak/mod.ts");
const { game3dRouter } = await mod("apps/game-3d/serve.ts");
const { world3dRouter } = await mod("apps/game-world3d/serve.ts");
const { buildingConfigRouter } = await mod("apps/building-config/serve.ts");
const { voxelEnvRouter } = await mod("apps/asset-voxel-env/serve.ts");
const { toolsCityRouter } = await mod("apps/generator-city/serve.ts");
const { mapGeneratorRouter } = await mod("apps/generator-map/serve.ts");
const { voxelRiggerRouter } = await mod("apps/asset-voxel-rigger/serve.ts");
const { addWorldRoutes } = await mod("libs/server/world/worldFiles.ts");
const { addGameRulesRoutes } = await mod("apps/game-rules/configFiles.ts");
const app = new Application();
// the people's files, and (for a trial) another entry served in place of the page's script
const ENTRY = Deno.env.get("ZEO_ENTRY");
app.use(async (ctx: any, next: any) => {
  const path = ctx.request.url.pathname;
  if (/^\/iso-config\/3d-people\/[\w]+\.(json|bin|webp)$/.test(path)) {
    ctx.response.type = path.split(".").pop();
    ctx.response.body = await Deno.readFile(`${root}/iso-config/3d-people/${path.slice(22)}`);
  } else await next();
});
app.use(async (ctx: any, next: any) => {
  await next();
  if (ENTRY && ctx.request.url.pathname === "/game-3d/main.ts") {
    const { bundleTs } = await mod("libs/server/webApp.ts");
    ctx.response.body = await bundleTs(`${root}/${ENTRY}`);
  }
  if (ctx.request.url.pathname === "/game-3d/main.ts" && typeof ctx.response.body === "string") {
    const m = ctx.response.body.match(/(?:var|const|let) (\w+) = new _?Scene3D\w*\(/);
    const g = ctx.response.body.match(/(?:var|const|let) (\w+) = new _?GameView\w*\(/);
    if (m) ctx.response.body += `\n;globalThis.__w3d = ${m[1]};`;
    if (g) ctx.response.body += `\n;globalThis.__jeu = ${g[1]};`;
  }
});
// The atelier page (essai/atelier.html): the pictures written by `zeo.py planche` in captures/planches/<building>/,
// shown at their real size; /atelier/etat.json lets the page see in a second that a file has changed.
const PLANCHES = Deno.env.get("ZEO_PLANCHES") ?? "D:/ZeoIso - Refonte visuelle/captures/planches";
const atelier = new Router();
atelier.get("/atelier/", async (ctx: any) => { ctx.response.type = "text/html"; ctx.response.body = await Deno.readTextFile(`${root}/apps/game-3d/essai/atelier.html`); });
atelier.get("/atelier/etat.json", async (ctx: any) => {
  const noms: string[] = [], dates: Record<string, number[]> = {};
  for await (const e of Deno.readDir(PLANCHES)) {
    if (!e.isDirectory) continue;
    noms.push(e.name);
    dates[e.name] = [];
    for await (const f of Deno.readDir(`${PLANCHES}/${e.name}`)) dates[e.name].push((await Deno.stat(`${PLANCHES}/${e.name}/${f.name}`)).mtime?.getTime() ?? 0);
  }
  ctx.response.body = { noms: noms.sort(), dates };
});
atelier.get("/atelier/f/:nom/:fichier", async (ctx: any) => {
  const { nom, fichier } = ctx.params;
  if (!/^[\w-]+$/.test(nom) || !/^[\w-]+\.(png|txt)$/.test(fichier)) { ctx.response.status = 404; return; }
  try { ctx.response.body = await Deno.readFile(`${PLANCHES}/${nom}/${fichier}`); ctx.response.type = fichier.endsWith("png") ? "image/png" : "text/plain; charset=utf-8"; } catch { ctx.response.status = 404; }
});
const world = new Router();
addWorldRoutes(world);
const rules = new Router();
addGameRulesRoutes(rules);
for (const r of [atelier, world, rules, toolsCityRouter, mapGeneratorRouter, buildingConfigRouter, voxelEnvRouter, voxelRiggerRouter, world3dRouter, game3dRouter]) app.use(r.routes());
app.addEventListener("listen", () => console.log(`PRET http://localhost:${port}/game-3d/`));
await app.listen({ hostname: "127.0.0.1", port: Number(port) });
