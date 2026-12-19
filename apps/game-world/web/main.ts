/// <reference lib="dom" />
/**
 * World - browser entry point.
 * Bundled on request by serve.ts (GET /game-world/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { mountHelpToggle, rememberSections } from "../../../libs/web/appShell.ts";
import { WorldApp } from "./app.ts";

new WorldApp().start();
mountAppNav("game-world");
mountHelpToggle("game-world");
rememberSections("game-world");
