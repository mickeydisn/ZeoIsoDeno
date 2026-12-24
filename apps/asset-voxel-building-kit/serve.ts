/**
 * Serve 3D Building Kits: /asset-voxel-building-kit/* -> apps/asset-voxel-building-kit/web/* (TS bundled on request, shared
 * css under /asset-voxel-building-kit/lib/: libs/server/webApp.ts), plus the buildings' routes (libs/server/building/buildings.ts).
 *
 * In webServer.ts:  app.use(voxelBuildingKitRouter.routes());
 * Alone:            deno run -A apps/asset-voxel-building-kit/serve.ts  (port 8093)
 */
import { addBuildingRoutes } from "../../libs/server/building/buildings.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";

export const VOXEL_BUILDING_KIT_MOUNT = "/asset-voxel-building-kit";

// API routes first: the static routes match every /asset-voxel-building-kit/ path.
const app = defineWebApp(import.meta.url, { mount: VOXEL_BUILDING_KIT_MOUNT, port: 8093, routes: (router) => addBuildingRoutes(router) });
export const voxelBuildingKitRouter = app.router;

if (import.meta.main) await app.serve();
