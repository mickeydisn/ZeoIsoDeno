/// <reference lib="dom" />
/**
 * City Config Editor - browser entry point.
 * Bundled on request by serve.ts (GET /generator-city/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { CityApp } from "./app.ts";

new CityApp().start();
mountAppNav("generator-city");
mountHelpToggle("generator-city");
rememberSections("generator-city");
