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

import { serveStatic as StaticRouterIso } from "./IsoGameAddon/game-iso/web/serveIso.ts";
import { serveStatic as serveStaticPallet } from "./IsoGameAddon/tools-old/web/servePallet.ts";
import { buildingRouter } from "./IsoGameAddon/generator-building/serveBuilding.ts";
import { composerRouter } from "./IsoGameAddon/asset-composer/serveComposer.ts";
import { sheetEditorRouter } from "./IsoGameAddon/asset-sheet-editor/serveSheetEditor.ts";
import { toolsCityRouter } from "./IsoGameAddon/generator-city/serveToolsCity.ts";
import { mapGeneratorRouter } from "./IsoGameAddon/generator-map/serveMapGenerator.ts";
import { animGeneratorRouter } from "./IsoGameAddon/generator-annimation/serveAnimGenerator.ts";
import { worldRouter } from "./IsoGameAddon/game-world/serveWorld.ts";
import { assetManagerRouter } from "./IsoGameAddon/asset-manager/serveAssetManager.ts";
import { homeRouter } from "./IsoGameAddon/home/serveHome.ts";
import { assetConfigRouter } from "./IsoGame/mapIso/asset/assetConfigFiles.ts";
import { configStoreRouter } from "./IsoGameAddon/lib/server/config/index.ts";
import { SERVER_PORT } from "./IsoConf/Constant.ts";
import { mapRouter } from "./IsoGame/map/persistence/map/mapRouter.ts";
import { userRouter } from "./IsoGame/map/persistence/user/userRouter.ts";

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
const port = SERVER_PORT;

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

// Config store: read / write / events of every IsoConf/ config (IsoGameAddon/lib/server/config)
const configRouter = configStoreRouter();
app.use(configRouter.routes());
app.use(configRouter.allowedMethods());

// Asset configs (IsoConf/asset-manager), for the game's asset loader
app.use(assetConfigRouter.routes());
app.use(assetConfigRouter.allowedMethods());

// Persistance
app.use(mapRouter.routes());
app.use(mapRouter.allowedMethods());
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

// /asset-manager/  (Asset sheet configs editor)
app.use(assetManagerRouter.routes());
app.use(assetManagerRouter.allowedMethods());

// /tools-old/
const palletStaticRouter = new Router();
palletStaticRouter.get("/tools-old/(.*)", serveStaticPallet);

app.use(palletStaticRouter.routes());
app.use(palletStaticRouter.allowedMethods());

// /generator-building/  (Building Config Editor)
app.use(buildingRouter.routes());
app.use(buildingRouter.allowedMethods());
app.use(composerRouter.routes());
app.use(composerRouter.allowedMethods());
app.use(sheetEditorRouter.routes());
app.use(sheetEditorRouter.allowedMethods());
app.use(toolsCityRouter.routes());
app.use(toolsCityRouter.allowedMethods());
app.use(mapGeneratorRouter.routes());
app.use(mapGeneratorRouter.allowedMethods());
// /generator-annimation/  (Animation Variants: recolour / resize body parts of the reference animations)
app.use(animGeneratorRouter.routes());
app.use(animGeneratorRouter.allowedMethods());
// /game-world/  (saved worlds: map config + saved tiles, one db per world)
app.use(worldRouter.routes());
app.use(worldRouter.allowedMethods());

console.log(`Server running on http://localhost:${port}`);

app.listen({ port: port });

// -----------------------
// -----------------------

/* -------------------------------------------------------------- */
/* -------------------------------------------------------------- */
/* -------------------------------------------------------------- */
