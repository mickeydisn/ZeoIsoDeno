/// <reference lib="dom" />
/**
 * Asset Manager - browser entry point.
 * Bundled on request by serve.ts (GET /asset-manager/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { AssetManagerApp } from "./app.ts";

new AssetManagerApp().start();
mountAppNav("asset-manager");
mountHelpToggle("asset-manager");
rememberSections("asset-manager");
