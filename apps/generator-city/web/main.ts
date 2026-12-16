/// <reference lib="dom" />
/**
 * City Config Editor - browser entry point.
 * Bundled on request by serveToolsCity.ts (GET /generator-city/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { CityApp } from "./app.ts";

new CityApp().start();
mountAppNav("generator-city");
