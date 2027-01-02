/**
 * Serve the Demo Dungeon: /demo-dungeon/* -> apps/demo-dungeon/web/* (TS bundled on request). The
 * places are made in the page; it only asks for the kits that draw the quarters of the game, for the recipes and for the sounds.
 *
 * In webServer.ts:  app.use(demoDungeonRouter.routes());
 * Alone, also for a phone of the same wifi:  deno task demo-dungeon  (port 8097; PORT overrides it)
 */
import { defineWebApp, pathFrom } from "../../libs/server/webApp.ts";
import { deckPack, feastPack, foundryPack, haulPack, metroSounds, researchKits } from "./kits.ts";
import { isDeck } from "./web/js/decks/decks.ts";
import { isFeast } from "./web/js/feast/places.ts";
import { isHaul } from "./web/js/haul/places.ts";

export const DEMO_DUNGEON_MOUNT = "/demo-dungeon";

const KITS = pathFrom(import.meta.url, "../../iso-config/asset-voxel-building-kit");
const RULES = pathFrom(import.meta.url, "../../iso-config/game-rules");
const SOUNDS = pathFrom(import.meta.url, "../../iso-config/game-sounds");
const app = defineWebApp(import.meta.url, {
  mount: DEMO_DUNGEON_MOUNT,
  port: 8097,
  routes: (router) => router
    .get(`${DEMO_DUNGEON_MOUNT}/api/kits.json`, async (ctx) => (ctx.response.body = await researchKits(KITS)))
    .get(`${DEMO_DUNGEON_MOUNT}/api/foundry.json`, async (ctx) => (ctx.response.body = await foundryPack(RULES)))
    .get(`${DEMO_DUNGEON_MOUNT}/api/sounds.json`, async (ctx) => (ctx.response.body = await metroSounds(SOUNDS)))
    .get(`${DEMO_DUNGEON_MOUNT}/api/haul/:id.json`, async (ctx) => {
      const { id } = ctx.params;
      if (isHaul(id)) ctx.response.body = await haulPack(id, KITS, RULES);
      else ctx.response.status = 404;
    })
    .get(`${DEMO_DUNGEON_MOUNT}/api/feast/:id.json`, async (ctx) => {
      const { id } = ctx.params;
      if (isFeast(id)) ctx.response.body = await feastPack(id, KITS);
      else ctx.response.status = 404;
    })
    .get(`${DEMO_DUNGEON_MOUNT}/api/deck/:id.json`, async (ctx) => {
      const { id } = ctx.params;
      if (isDeck(id)) ctx.response.body = await deckPack(id, KITS, RULES);
      else ctx.response.status = 404;
    }),
});
export const demoDungeonRouter = app.router;

if (import.meta.main) await app.serve();
