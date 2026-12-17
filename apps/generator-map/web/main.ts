/// <reference lib="dom" />
/**
 * Map Generator - browser entry point.
 * Bundled on request by serve.ts (GET /generator-map/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { MapApp } from "./app.ts";

new MapApp().start();
mountAppNav("generator-map");
