/** GET /game-3d/api/sounds -> { configs: { name: sound file } }: every sound of iso-config/game-sounds/ at once. */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { configStore } from "../config/index.ts";

export function addSoundRoutes(router: Router): void {
  router.get("/game-3d/api/sounds", async (ctx) => {
    const { entries } = await configStore.readAll("game-sounds");
    ctx.response.body = { configs: Object.fromEntries(entries.map((e) => [e.name, e.value])) };
  });
}
