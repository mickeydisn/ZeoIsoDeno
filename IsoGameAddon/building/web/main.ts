/// <reference lib="dom" />
/**
 * Building Config Editor - browser entry point.
 * Bundled on request by serveBuilding.ts (GET /building/main.ts).
 */
import { EditorApp } from "./app.ts";

new EditorApp().start();
