/**
 * Serve the 3D render settings (light, effects, ground, free camera): /game-world3d/* -> apps/game-world3d/web/*
 * The look is saved in iso-config/3d-render/ (configFiles.ts); the game that uses it is apps/game-3d.
 * It saves edited maps (savedMaps.ts),
 * and reads the items' 3D models with the Voxel Environment state (libs/server/voxel/voxelFiles.ts).
 *
 * In webServer.ts:  app.use(world3dRouter.routes());
 * Alone:            deno run -A apps/game-world3d/serve.ts  (port 8091)
 */
import { defineWebApp, serveStandalone } from "../../libs/server/webApp.ts";
import { addSavedMapRoutes } from "./savedMaps.ts";
import { addRenderRoutes } from "./configFiles.ts";
import { addVoxelEnvStateRoute } from "../../libs/server/voxel/voxelFiles.ts";

export const WORLD3D_MOUNT = "/game-world3d";

const app = defineWebApp(import.meta.url, { mount: WORLD3D_MOUNT, port: 8091, routes: (router) => (addRenderRoutes(router), addSavedMapRoutes(router)) });
export const world3dRouter = app.router;

if (import.meta.main) {
  // alone, the Voxel Environment API must be served too (the main server already has it)
  const { Router } = await import("https://deno.land/x/oak/mod.ts");
  const router = new Router();
  addVoxelEnvStateRoute(router);
  router.use(app.router.routes());
  await serveStandalone(router, Number(Deno.env.get("PORT") ?? 8091), WORLD3D_MOUNT);
}
