/// <reference lib="dom" />
/**
 * Sheet Editor - browser entry point.
 * Bundled on request by serveSheetEditor.ts (GET /sheet-editor/main.ts).
 */
import { mountAppNav } from "../../core/web/appNav.ts";
import { SheetEditorApp } from "./app.ts";

new SheetEditorApp().start();
mountAppNav("sheet-editor");
