/**
 * The 3D side of the site, served only when it is there (webServer.ts loads this file if apps/game-3d exists):
 * the links of the two 3D apps for the apps menu (libs/web/appNav.ts reads them from here).
 */
import { Router } from "https://deno.land/x/oak/mod.ts";
import { type AppLink, MENU_3D_PATH } from "./libs/web/appNav.ts";

export const MENU_3D: readonly AppLink[] = [
  { id: "game-3d", icon: "🎮", name: "Game 3D", path: "/game-3d/", hint: "The game in 3D", section: "Game" },
  { id: "game-world3d", icon: "🏔️", name: "3D Render", path: "/game-world3d/", hint: "How the 3D world is drawn: ground, light, effects, with a free camera", section: "Game Engine Config" },
];

export const menu3dRouter = new Router().get(MENU_3D_PATH, (ctx) => {
  // An app running alone on its own port reads the menu from the main server.
  ctx.response.headers.set("Access-Control-Allow-Origin", "*");
  ctx.response.body = MENU_3D;
});
