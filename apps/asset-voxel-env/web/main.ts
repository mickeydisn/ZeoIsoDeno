/// <reference lib="dom" />
/**
 * Voxel Environment - browser entry point.
 * Bundled on request by serve.ts (GET /asset-voxel-env/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { VoxelEnvApp } from "./app.ts";

new VoxelEnvApp().start();
mountAppNav("asset-voxel-env");
