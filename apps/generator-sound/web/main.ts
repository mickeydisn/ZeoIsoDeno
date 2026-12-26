/// <reference lib="dom" />
/**
 * Sound Workshop - the apps menu, and the parts that read and write the game's files: its sounds in the tab Sons
 * and the tab Musique. The rest of the page is plain scripts (ecran.js and the shared engine), loaded by index.html.
 */
import { mountAppNav } from "../../../libs/web/appNav.ts";
import { startMusic } from "./musique.ts";

mountAppNav("generator-sound");
void startMusic();
