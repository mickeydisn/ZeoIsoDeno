/**
 * Serve the game in 3D: /game-3d/* -> apps/game-3d/web/*
 * The page reads the rules, the maps, the models and the render config from the other apps' APIs.
 *
 * In webServer.ts:  app.use(game3dRouter.routes());
 */
import { addSoundRoutes } from "../../libs/server/sound/soundRoutes.ts";
import { addBuildingEditsRoute } from "../../libs/server/voxel/buildingEdits.ts";
import { addAnimalRoutes } from "../../libs/server/animals/animalRoutes.ts";
import { addPeopleRoutes } from "../../libs/server/people/peopleRoutes.ts";
import { defineWebApp } from "../../libs/server/webApp.ts";

export const game3dRouter = defineWebApp(import.meta.url, { mount: "/game-3d", port: 8095, routes: (r) => (addSoundRoutes(r), addBuildingEditsRoute(r, "/game-3d"), addAnimalRoutes(r, "/game-3d"), addPeopleRoutes(r)) }).router;
