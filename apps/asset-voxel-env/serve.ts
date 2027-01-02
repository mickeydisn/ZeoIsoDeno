/**
 * Serve the Voxel Environment: /asset-voxel-env/* -> apps/asset-voxel-env/web/*
 * (TS bundled on request, shared css under /asset-voxel-env/lib/: see lib/server/webApp.ts),
 * plus the config API of configFiles.ts.
 *
 * In webServer.ts:  app.use(voxelEnvRouter.routes());
 * Alone:            deno run -A apps/asset-voxel-env/serve.ts  (port 8092)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addGameUseRoute } from "../../libs/server/asset/gameUse.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const VOXEL_ENV_MOUNT = "/asset-voxel-env";

// API routes first: the static routes match every /asset-voxel-env/ path.
const app = defineWebApp(import.meta.url, {
  mount: VOXEL_ENV_MOUNT,
  port: 8092,
  routes: (router) => {
    addGameUseRoute(router, `${VOXEL_ENV_MOUNT}/api`);
    addConfigRoutes(router);
  },
});
export const voxelEnvRouter = app.router;

if (import.meta.main) await app.serve();
