/// <reference lib="dom" />
/**
 * Sheet Editor - browser entry point.
 * Bundled on request by serve.ts (GET /asset-sheet-editor/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { SheetEditorApp } from "./app.ts";

new SheetEditorApp().start();
mountAppNav("asset-sheet-editor");
mountHelpToggle("asset-sheet-editor");
rememberSections("asset-sheet-editor");
