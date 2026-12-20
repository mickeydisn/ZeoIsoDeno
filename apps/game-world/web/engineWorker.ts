/// <reference lib="webworker" />
/**
 * The game engine, headless, for one world: the same iso-game worker as
 * game-iso (apps/game-iso/web/js/gameWorker.ts). engine.ts starts it with
 * `?world=<name>&autoSync=0` and then sends `viewInit`.
 * Bundled on request like main.ts (GET /game-world/engineWorker.ts).
 * (worker.ts, next to it, is the map-block worker.)
 */
import "@iso-game/runtime/gameWorker.ts";
