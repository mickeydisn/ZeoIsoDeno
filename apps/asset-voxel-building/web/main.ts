/// <reference lib="dom" />
/** Entry point of Voxel Building. */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { VoxelBuildingApp } from "./app.ts";

mountAppNav("asset-voxel-building");
new VoxelBuildingApp().start();
