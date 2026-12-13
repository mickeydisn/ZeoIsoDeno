/**
 * Serve the Sheet Editor: /sheet-editor/* -> IsoGameAddon/sheet-editor/web/*.
 *
 * Static files + TS bundling (core/server/webApp.ts), plus the API of
 * configFiles.ts: the source sheets of img/asset-gen, their modifiers in
 * IsoConf/sheet-editor/, and the <name>_fixed.png written from them.
 *
 * In webServer.ts:  app.use(sheetEditorRouter.routes());
 * Alone:            deno run -A IsoGameAddon/sheet-editor/serveSheetEditor.ts  (port 8085)
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { mountWebApp, pathFrom, serveStandalone } from "../core/server/webApp.ts";
import { addConfigRoutes } from "./configFiles.ts";

export const SHEET_EDITOR_MOUNT = "/sheet-editor";

export const sheetEditorRouter = new Router();
addConfigRoutes(sheetEditorRouter);
mountWebApp(sheetEditorRouter, {
  mount: SHEET_EDITOR_MOUNT,
  webDir: pathFrom(import.meta.url, "./web"),
});

if (import.meta.main) {
  await serveStandalone(sheetEditorRouter, Number(Deno.env.get("PORT") ?? 8085), SHEET_EDITOR_MOUNT);
}
