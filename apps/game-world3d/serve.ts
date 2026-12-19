/**
 * Serve the 3D world creator: /game-world3d/* -> apps/game-world3d/web/*
 * It reads and saves worlds with the World API (libs/server/world/worldFiles.ts),
 * and reads the items' 3D models with the Voxel Environment state (libs/server/voxel/voxelFiles.ts).
 *
 * In webServer.ts:  app.use(world3dRouter.routes());
 * Alone:            deno run -A apps/game-world3d/serve.ts  (port 8091)
 */
import { defineWebApp, serveStandalone } from "../../libs/server/webApp.ts";
import { addWorldRoutes } from "../../libs/server/world/worldFiles.ts";
import { addVoxelEnvStateRoute } from "../../libs/server/voxel/voxelFiles.ts";

export const WORLD3D_MOUNT = "/game-world3d";

const app = defineWebApp(import.meta.url, { mount: WORLD3D_MOUNT, port: 8091 });
export const world3dRouter = app.router;

if (import.meta.main) {
  // alone, the World and Voxel Environment APIs must be served too (the main server already has them)
  const { Router } = await import("https://deno.land/x/oak/mod.ts");
  const router = new Router();
  addWorldRoutes(router);
  addVoxelEnvStateRoute(router);
  router.use(app.router.routes());
  await serveStandalone(router, Number(Deno.env.get("PORT") ?? 8091), WORLD3D_MOUNT);
}
