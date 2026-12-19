/// <reference lib="dom" />
/**
 * Voxel Environment - browser entry point.
 * Bundled on request by serve.ts (GET /asset-voxel-env/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { VoxelEnvApp } from "./app.ts";

new VoxelEnvApp().start();
mountAppNav("asset-voxel-env");
mountHelpToggle("asset-voxel-env");
rememberSections("asset-voxel-env");
