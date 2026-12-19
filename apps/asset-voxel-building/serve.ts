/**
 * Serve the Voxel Building app: /asset-voxel-building/* -> apps/asset-voxel-building/web/*
 * (TS bundled on request, shared css under /asset-voxel-building/lib/: see libs/server/webApp.ts),
 * plus the config API of configFiles.ts.
 *
 * In webServer.ts:  app.use(voxelBuildingRouter.routes());
 * Alone:            deno run -A apps/asset-voxel-building/serve.ts  (port 8093)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const VOXEL_BUILDING_MOUNT = "/asset-voxel-building";

// API routes first: the static routes match every /asset-voxel-building/ path.
const app = defineWebApp(import.meta.url, { mount: VOXEL_BUILDING_MOUNT, port: 8093, routes: addConfigRoutes });
export const voxelBuildingRouter = app.router;

if (import.meta.main) await app.serve();
