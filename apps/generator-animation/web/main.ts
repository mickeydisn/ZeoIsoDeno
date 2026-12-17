/// <reference lib="dom" />
/**
 * Animation Variants - browser entry point.
 * Bundled on request by serve.ts (GET /generator-animation/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { AnimGenApp } from "./app.ts";

void new AnimGenApp().start();
mountAppNav("generator-animation");
