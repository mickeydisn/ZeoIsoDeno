/// <reference lib="dom" />
/**
 * City Config Editor - browser entry point.
 * Bundled on request by serveToolsCity.ts (GET /tools-city/main.ts).
 */
import { mountAppNav } from "../../core/web/appNav.ts";
import { CityApp } from "./app.ts";

new CityApp().start();
mountAppNav("tools-city");
