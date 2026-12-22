/**
 * The 3D side of the dev server: its routes and its menu links. webServer.ts loads this file only if it is
 * there, so the 2D runs without iso-3d/.
 *
 *   const three = await import("./iso-3d/serve3d.ts");
 *   app.use(three.router3d.routes());
 */
import type { ExtraApp } from "../libs/web/appNav.ts";

export { world3dRouter as router3d } from "../apps/game-world3d/serve.ts";

/** The 3D apps, listed to the 2D pages by GET /api/apps. */
export const APPS_3D: readonly ExtraApp[] = [
  {
    id: "game-world3d",
    icon: "🏔️",
    name: "3D World",
    path: "/game-world3d/",
    hint: "Create a new world and walk it in 3D",
    section: "Game",
    after: "game-world",
    hero: "Open in 3D",
    game: "/game-world3d/?jeu",
  },
];
