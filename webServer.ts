// import { Application } from "jsr:@oak/oak/application";
// import { Router } from "jsr:@oak/oak/router";

import {
  Application,
  Context,
  Router,
  send,
} from "https://deno.land/x/oak/mod.ts";
import { denoPlugins } from "jsr:@luca/esbuild-deno-loader@^0.11.1";
import * as esbuild from "npm:esbuild@0.20.2";

import { serveStatic as StaticRouterIso } from "./apps/game-iso/web/serveIso.ts";
import { gameIso2Router } from "./apps/game-iso2/serve.ts";
import { serveStatic as serveStaticPallet } from "./apps/other-tools/web/servePallet.ts";
import { voxelRiggerRouter } from "./apps/asset-voxel-rigger/serve.ts";
import { voxelEnvRouter } from "./apps/asset-voxel-env/serve.ts";
import { voxelBuildingRouter } from "./apps/asset-voxel-building/serve.ts";
import { buildingGraphRouter } from "./apps/generator-building-graph/serve.ts";
import { voxelBuildingKitRouter } from "./apps/asset-voxel-building-kit/serve.ts";
import { buildingKitRouter } from "./apps/asset-building-kit/serve.ts";
import { buildingConfigRouter } from "./apps/building-config/serve.ts";
import { composerRouter } from "./apps/asset-composer/serve.ts";
import { sheetEditorRouter } from "./apps/asset-sheet-editor/serve.ts";
import { toolsCityRouter } from "./apps/generator-city/serve.ts";
import { gameRulesRouter } from "./apps/game-rules/serve.ts";
import { gameRulesGraphRouter } from "./apps/game-rules-graph/serve.ts";
import { mapGeneratorRouter } from "./apps/generator-map/serve.ts";
import { animGeneratorRouter } from "./apps/generator-animation/serve.ts";
import { soundRouter } from "./apps/generator-sound/serve.ts";
import { worldRouter } from "./apps/game-world/serve.ts";
import { assetManagerRouter } from "./apps/asset-manager/serve.ts";
import { homeRouter } from "./apps/home/serve.ts";
import { assetConfigRouter } from "./libs/server/asset/assetConfigFiles.ts";
import { configStoreRouter } from "./libs/server/config/index.ts";
import { savesRouter } from "./libs/server/saves/routes.ts";
import { appsAnswers } from "./libs/server/webApp.ts";
import { SERVER_PORT } from "@iso-engine/config/paths.ts";
import { mapRouter } from "./libs/server/world/mapRouter.ts";
import { createUserRouter } from "./libs/server/world/userRouter.ts";
import { serverDataBase } from "./libs/server/world/serverDatabase.ts";

export const serveStatic = async (context: Context) => {
  const filePath = context.request.url.pathname;
  const rootDir = `${Deno.cwd()}/`;
  // console.log(rootDir, filePath);
  try {
    await send(context, filePath, { root: rootDir, index: "index.html" });
  } catch {
    context.response.status = 404;
    context.response.body = "File not found";
  }
};

export const serveStatic2 = async (ctx: Context) => {
  let filename = ctx.request.url.pathname;
  console.log("serveStatic2:", filename);
  if (filename === "./") filename = "./index.html";

  if (filename.endsWith(".ts")) {
    console.log("TS", filename);
    const result = await esbuild.build({
      plugins: [...denoPlugins()],
      entryPoints: ["." + filename],
      write: false,
      bundle: true,
      format: "esm",
    });
    ctx.response.headers.set("Content-Type", "application/javascript");
    ctx.response.body = result.outputFiles[0].text;
    ctx.response.status = 200;
  } else {
    // Remove leading slash for send() to work correctly with root
    const cleanPath = filename.replace(/^\//, "");
    await send(ctx, cleanPath, { root: Deno.cwd() });
  }
};

const router = new Router();
router.get("/img/(.*)", serveStatic2);

// Editor static file router — serves /editor/* web files

const app = new Application();
const port = Number(Deno.env.get("PORT")) || SERVER_PORT;

// A browser tab that closes (or reloads) while the SSE stream /api/config/events is open makes
// Oak write to a dead socket. That's normal, so don't log it as a server error.
app.addEventListener("error", (evt) => {
  const url = evt.context?.request.url.pathname ?? "";
  if (url.endsWith("/events")) {
    evt.preventDefault();
  }
});

// Middleware to add required headers
app.use(async (ctx: Context, next) => {
  ctx.response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  ctx.response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  // Add CORS headers for resource loading in workers
  ctx.response.headers.set("Access-Control-Allow-Origin", "*");
  ctx.response.headers.set(
    "Access-Control-Allow-Methods",
    "GET, POST, OPTIONS",
  );
  await next();
});

// Config store: read / write / events of every iso-config/ config (libs/server/config)
const configRouter = configStoreRouter();
app.use(configRouter.routes());
app.use(configRouter.allowedMethods());

// Asset configs (iso-config/asset-manager), for the game's asset loader
app.use(assetConfigRouter.routes());
app.use(assetConfigRouter.allowedMethods());

// The saved games kept in the project: /api/saves (iso-saves/)
const saves = savesRouter();
app.use(saves.routes());
app.use(saves.allowedMethods());

// Persistance
app.use(mapRouter.routes());
app.use(mapRouter.allowedMethods());
/** The only player for now (no accounts yet). */
const userRouter = createUserRouter(serverDataBase, "mickey-test");
app.use(userRouter.routes());
app.use(userRouter.allowedMethods());

// Then mount the main router
app.use(router.routes());
app.use(router.allowedMethods());

// /  and /home/  (home page: every app, by section)
app.use(homeRouter.routes());
app.use(homeRouter.allowedMethods());

// /game-iso/
const isoStaticRouter = new Router();
isoStaticRouter.get("/game-iso/(.*)", StaticRouterIso);

app.use(isoStaticRouter.routes());
app.use(isoStaticRouter.allowedMethods());

// /game-iso2/  (the full game in 2D iso, with its own saved world)
app.use(gameIso2Router.routes());
app.use(gameIso2Router.allowedMethods());

// /asset-manager/  (Asset sheet configs editor)
app.use(assetManagerRouter.routes());
app.use(assetManagerRouter.allowedMethods());

// /asset-voxel-rigger/  (Voxel Sprite Rigger)
app.use(voxelRiggerRouter.routes());
app.use(voxelRiggerRouter.allowedMethods());
app.use(voxelBuildingRouter.routes());
app.use(voxelBuildingRouter.allowedMethods());
app.use(voxelEnvRouter.routes());
app.use(voxelEnvRouter.allowedMethods());

// /other-tools/
const palletStaticRouter = new Router();
palletStaticRouter.get("/other-tools/(.*)", serveStaticPallet);

app.use(palletStaticRouter.routes());
app.use(palletStaticRouter.allowedMethods());

// The buildings, a tool for each layer of configs: the graph, the 3D kits, the 2D kits, then the building itself.
for (const r of [buildingGraphRouter, voxelBuildingKitRouter, buildingKitRouter, buildingConfigRouter]) {
  app.use(r.routes());
  app.use(r.allowedMethods());
}
app.use(composerRouter.routes());
app.use(composerRouter.allowedMethods());
app.use(sheetEditorRouter.routes());
app.use(sheetEditorRouter.allowedMethods());
app.use(toolsCityRouter.routes());
app.use(toolsCityRouter.allowedMethods());
app.use(mapGeneratorRouter.routes());
app.use(mapGeneratorRouter.allowedMethods());
// /generator-animation/  (Animation Variants: recolour / resize body parts of the reference animations)
app.use(animGeneratorRouter.routes());
app.use(animGeneratorRouter.allowedMethods());
// /generator-sound/  (Sound Workshop: sound effects made by calculation)
app.use(soundRouter.routes());
app.use(soundRouter.allowedMethods());
// /game-world/  (saved worlds: map config + saved tiles, one db per world)
app.use(worldRouter.routes());
app.use(worldRouter.allowedMethods());
// The 3D, only if it is there:  /game-world3d/  (settings of the 3D render)  and  /game-3d/  (the game)
if (await Deno.stat(new URL("./apps/game-3d/serve.ts", import.meta.url)).catch(() => null)) {
  const { world3dRouter } = await import("./apps/game-world3d/serve.ts");
  const { game3dRouter } = await import("./apps/game-3d/serve.ts");
  const { menu3dRouter } = await import("./serve3d.ts");
  for (const r of [menu3dRouter, world3dRouter, game3dRouter]) {
    app.use(r.routes());
    app.use(r.allowedMethods());
  }
}
app.use(appsAnswers(true));
// /game-rules/  (Game Rules Editor) and /game-rules/api/state  (the rules of the game: iso-config/game-rules)
app.use(gameRulesRouter.routes());
app.use(gameRulesRouter.allowedMethods());

// /game-rules-graph/  (the tech tree as a graph; reads and writes with the /game-rules/api above)
app.use(gameRulesGraphRouter.routes());
app.use(gameRulesGraphRouter.allowedMethods());

console.log(`Server running on http://localhost:${port}`);

app.listen({ port: port });

// -----------------------
// -----------------------

/* -------------------------------------------------------------- */
/* -------------------------------------------------------------- */
/* -------------------------------------------------------------- */
