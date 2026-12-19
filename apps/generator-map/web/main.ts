/// <reference lib="dom" />
/**
 * Map Generator - browser entry point.
 * Bundled on request by serve.ts (GET /generator-map/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { MapApp } from "./app.ts";

mountAppNav("generator-map");
mountHelpToggle("generator-map");
new MapApp().start();
rememberSections("generator-map");
