/// <reference lib="dom" />
/**
 * World - browser entry point.
 * Bundled on request by serveWorld.ts (GET /game-world/main.ts).
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { WorldApp } from "./app.ts";

new WorldApp().start();
mountAppNav("game-world");
