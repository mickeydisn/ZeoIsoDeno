/// <reference lib="dom" />
/**
 * Animation Variants - browser entry point.
 * Bundled on request by serve.ts (GET /generator-animation/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { AnimGenApp } from "./app.ts";

void new AnimGenApp().start();
mountAppNav("generator-animation");
mountHelpToggle("generator-animation");
rememberSections("generator-animation");
