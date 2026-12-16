/// <reference lib="dom" />
/**
 * Row Composer - browser entry point.
 * Bundled on request by serveComposer.ts (GET /asset-composer/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { ComposerApp } from "./app.ts";
import { installDebugApi } from "./debugApi.ts";

const app = new ComposerApp();
app.start();
installDebugApi(app);
mountAppNav("asset-composer");
