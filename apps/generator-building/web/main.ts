/// <reference lib="dom" />
/**
 * Building Config Editor - browser entry point.
 * Bundled on request by serve.ts (GET /generator-building/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { EditorApp } from "./app.ts";

new EditorApp().start();
mountAppNav("generator-building");
mountHelpToggle("generator-building");
rememberSections("generator-building");
