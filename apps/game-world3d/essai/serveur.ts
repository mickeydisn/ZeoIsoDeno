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
const { world3dRouter } = await mod("apps/game-world3d/serve.ts");
const { voxelBuildingRouter } = await mod("apps/asset-voxel-building/serve.ts");
const { voxelEnvRouter } = await mod("apps/asset-voxel-env/serve.ts");
const { buildingRouter } = await mod("apps/generator-building/serve.ts");
const { toolsCityRouter } = await mod("apps/generator-city/serve.ts");
const { mapGeneratorRouter } = await mod("apps/generator-map/serve.ts");
const { voxelRiggerRouter } = await mod("apps/asset-voxel-rigger/serve.ts");
const { addWorldRoutes } = await mod("libs/server/world/worldFiles.ts");
const { addGameRulesRoutes } = await mod("apps/game-rules/configFiles.ts");
const app = new Application();
app.use(async (ctx: any, next: any) => {
  await next();
  if (ctx.request.url.pathname === "/game-world3d/main.ts" && typeof ctx.response.body === "string") {
    const m = ctx.response.body.match(/(?:var|const|let) (\w+) = new _?Scene3D\w*\(/);
    const g = ctx.response.body.match(/(?:var|const|let) (\w+) = new _?GameView\w*\(/);
    if (m) ctx.response.body += `\n;globalThis.__w3d = ${m[1]};`;
    if (g) ctx.response.body += `\n;globalThis.__jeu = ${g[1]};`;
  }
});
const world = new Router();
addWorldRoutes(world);
const rules = new Router();
addGameRulesRoutes(rules);
for (const r of [world, rules, toolsCityRouter, mapGeneratorRouter, buildingRouter, voxelBuildingRouter, voxelEnvRouter, voxelRiggerRouter, world3dRouter]) app.use(r.routes());
app.addEventListener("listen", () => console.log(`PRET http://localhost:${port}/game-world3d/`));
await app.listen({ hostname: "127.0.0.1", port: Number(port) });
