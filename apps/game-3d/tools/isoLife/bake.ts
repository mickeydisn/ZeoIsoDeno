/**
 * Bakes the iso life sheets (people, animals, vehicles, nature) into
 * img/asset-opti/life/ and their Asset Manager groups.
 * `deno run -A --no-lock apps/game-3d/tools/isoLife/bake.ts [family...]`
 */
import { encodePng } from "@iso-engine/raster/png.ts";
import { lifeGroup, lifeSheet } from "@iso-engine/asset/isoLife/sheet.ts";
import type { Job } from "./job.ts";
import { writeNature } from "./natureSheet.ts";
import { writeGround } from "./groundSheet.ts";
import { vehicleJobs } from "./vehicles.ts";
import { BEAST_CELL, beastAnims, BEASTS } from "@iso-engine/asset/isoLife/animals.ts";
import { ASTRONAUT, astronautAnims, PERSON_CELL, tradeAnims, TRADES } from "@iso-engine/asset/isoLife/people.ts";

const root = new URL("../../../../", import.meta.url);
const PNG_DIR = new URL("img/asset-opti/life/", root), CONF_DIR = new URL("iso-config/asset-manager/", root);

export const FAMILIES: Record<string, () => Job[]> = {
  player: () => [{ group: `life_man_${ASTRONAUT.hat === "helmetSpace" ? "astronaut" : "player"}`, cell: PERSON_CELL, anims: astronautAnims }],
  people: () => TRADES.flatMap((t) => [true, false].map((f) => ({ group: `life_man_${t}_${f ? "f" : "m"}`, cell: PERSON_CELL, anims: () => tradeAnims(t, f) }))),
  animals: () => BEASTS.map((b) => ({ group: `life_beast_${b}`, cell: BEAST_CELL, anims: () => beastAnims(b) })),
  vehicles: vehicleJobs,
};

export async function write(job: Job): Promise<number> {
  const anims = job.anims(), png = await encodePng(lifeSheet(anims, job.cell, job.turn));
  await Deno.writeFile(new URL(`${job.group}.png`, PNG_DIR), png);
  await Deno.writeTextFile(new URL(`${job.group}.json`, CONF_DIR), JSON.stringify(lifeGroup(job.group, anims, job.cell), null, 2) + "\n");
  return png.length;
}

if (import.meta.main) {
  await Deno.mkdir(PNG_DIR, { recursive: true });
  for (const family of Deno.args.length ? Deno.args : [...Object.keys(FAMILIES), "nature", "ground"]) {
    let bytes = 0;
    if (family === "nature") bytes = await writeNature(PNG_DIR, CONF_DIR);
    else if (family === "ground") bytes = await writeGround(PNG_DIR, CONF_DIR);
    else for (const job of FAMILIES[family]()) bytes += await write(job);
    console.log(family, (bytes / 1e6).toFixed(2), "MB");
  }
}
