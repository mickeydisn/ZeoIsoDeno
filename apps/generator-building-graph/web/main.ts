/// <reference lib="dom" />
/**
 * Building Graph - browser entry point.
 * Bundled on request by serve.ts (GET /generator-building-graph/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { buildingSteps } from "../../../libs/web/studio/steps.ts";
import { EditorApp } from "./app.ts";

document.querySelector("header.top .brand")!.after(buildingSteps("generator-building-graph"));
new EditorApp().start();
mountAppNav("generator-building-graph");
mountHelpToggle("generator-building-graph");
rememberSections("generator-building-graph");
