import { setGrowPace } from "@iso-game/runtime/growPace.ts";
import "@iso-game/runtime/sceneWorker.ts"; // the drawing of the game, in this thread

// a piece is built twice as fast here as in the game
setGrowPace(2);
