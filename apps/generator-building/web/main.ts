/// <reference lib="dom" />
/**
 * Building Config Editor - browser entry point.
 * Bundled on request by serveBuilding.ts (GET /generator-building/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { EditorApp } from "./app.ts";

new EditorApp().start();
mountAppNav("generator-building");
