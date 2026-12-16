/**
 * Serve the Sheet Editor: /asset-sheet-editor/* -> IsoGameAddon/asset-sheet-editor/web/*.
 *
 * Static files + TS bundling (lib/server/webApp.ts), plus the API of
 * configFiles.ts: the source sheets of img/asset-gen, their modifiers in
 * IsoConf/asset-sheet-editor/, and the <name>_fixed.png written from them.
 *
 * In webServer.ts:  app.use(sheetEditorRouter.routes());
 * Alone:            deno run -A IsoGameAddon/asset-sheet-editor/serveSheetEditor.ts  (port 8085)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../lib/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const SHEET_EDITOR_MOUNT = "/asset-sheet-editor";

export const sheetEditorRouter = new Router();
addConfigRoutes(sheetEditorRouter);
mountWebApp(sheetEditorRouter, {
  mount: SHEET_EDITOR_MOUNT,
  webDir: pathFrom(import.meta.url, "./web"),
});

if (import.meta.main) {
  await serveStandalone(sheetEditorRouter, Number(Deno.env.get("PORT") ?? 8085), SHEET_EDITOR_MOUNT);
}
