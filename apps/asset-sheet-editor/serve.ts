/**
 * Serve the Sheet Editor: /asset-sheet-editor/* -> apps/asset-sheet-editor/web/*.
 *
 * Static files + TS bundling (lib/server/webApp.ts), plus the API of
 * configFiles.ts: the source sheets of img/asset-gen, their modifiers in
 * iso-config/asset-sheet-editor/, and the <name>_fixed.png written from them.
 *
 * In webServer.ts:  app.use(sheetEditorRouter.routes());
 * Alone:            deno run -A apps/asset-sheet-editor/serve.ts  (port 8085)
 */
import { defineWebApp } from "../../libs/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const SHEET_EDITOR_MOUNT = "/asset-sheet-editor";

// API routes first: the static routes match every /asset-sheet-editor/ path.
const app = defineWebApp(import.meta.url, { mount: SHEET_EDITOR_MOUNT, port: 8085, routes: addConfigRoutes });
export const sheetEditorRouter = app.router;

if (import.meta.main) await app.serve();
