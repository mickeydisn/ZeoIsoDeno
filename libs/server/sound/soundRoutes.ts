/** GET /game-iso2/api/sounds -> { configs: { name: sound file } }: every sound of iso-config/game-sounds/ at once. */
import type { Router } from "https://deno.land/x/oak/mod.ts";
import { MUSIC_DIR } from "../../engine/config/paths.ts";
import { configStore } from "../config/index.ts";

/** { age: url } of the recorded pieces there are (ogg first). */
async function recordedMusic(): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  try {
    for await (const f of Deno.readDir(MUSIC_DIR)) {
      const [, age, ext] = f.name.match(/^(\d+)\.(ogg|mp3)$/) ?? [];
      if (age && (ext === "ogg" || !files[age])) files[age] = `/game-iso2/api/music/${f.name}`;
    }
  } catch (err) {
    if (!(err instanceof Deno.errors.NotFound)) throw err;
  }
  return files;
}

export function addSoundRoutes(router: Router): void {
  router.get("/game-iso2/api/music", async (ctx) => {
    ctx.response.body = { files: await recordedMusic() };
  });
  router.get("/game-iso2/api/music/:file", async (ctx) => {
    const file = ctx.params.file ?? "";
    if (!/^\d+\.(ogg|mp3)$/.test(file)) return;
    ctx.response.body = await Deno.readFile(`${MUSIC_DIR}/${file}`);
    ctx.response.type = file.endsWith("ogg") ? "audio/ogg" : "audio/mpeg";
  });
  router.get("/game-iso2/api/sounds", async (ctx) => {
    const { entries } = await configStore.readAll("game-sounds");
    ctx.response.body = { configs: Object.fromEntries(entries.map((e) => [e.name, e.value])) };
  });
}
