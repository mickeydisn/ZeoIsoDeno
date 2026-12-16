/// <reference lib="dom" />
/**
 * Sheet Editor - browser entry point.
 * Bundled on request by serveSheetEditor.ts (GET /asset-sheet-editor/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { SheetEditorApp } from "./app.ts";

new SheetEditorApp().start();
mountAppNav("asset-sheet-editor");
