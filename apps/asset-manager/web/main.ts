/// <reference lib="dom" />
/**
 * Asset Manager - browser entry point.
 * Bundled on request by serveAssetManager.ts (GET /asset-manager/main.ts).
 */
import { mountAppNav } from "../../lib/web/appNav.ts";
import { AssetManagerApp } from "./app.ts";

new AssetManagerApp().start();
mountAppNav("asset-manager");
