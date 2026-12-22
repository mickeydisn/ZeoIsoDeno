/**
 * Voxel Sprite Rigger — entry point: the header first, then the page itself (app/), which loads three.js.
 */
import { mountAppNav } from "../../../../libs/web/appNav.ts";
import {
  mountHelpToggle,
  rememberSections,
} from "../../../../libs/web/appShell.ts";

mountAppNav("asset-voxel-rigger");
mountHelpToggle("asset-voxel-rigger");
rememberSections("asset-voxel-rigger");

await import("./app/start.ts");
