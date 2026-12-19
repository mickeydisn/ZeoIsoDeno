/// <reference lib="dom" />
/**
 * Voxel Building - browser entry point.
 * Bundled on request by serve.ts (GET /asset-voxel-building/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { VoxelBuildingApp } from "./app.ts";

new VoxelBuildingApp().start();
mountAppNav("asset-voxel-building");
