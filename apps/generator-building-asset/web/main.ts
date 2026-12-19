/// <reference lib="dom" />
/**
 * Building Asset Editor - browser entry point.
 * Bundled on request by serve.ts (GET /generator-building-asset/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { BuildingAssetApp } from "./app.ts";

new BuildingAssetApp().start();
mountAppNav("generator-building-asset");
mountHelpToggle("generator-building-asset");
rememberSections("generator-building-asset");
