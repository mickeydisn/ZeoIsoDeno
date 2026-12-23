/**
 * Bakes the iso life sheets (people, animals, vehicles, nature) into
 * img/asset-opti/life/ and their Asset Manager groups.
 * `deno run -A --no-lock apps/game-3d/tools/isoLife/bake.ts [family...]`
 */
import { encodePng } from "@iso-engine/raster/png.ts";
import { type Anim, type Cell, lifeGroup, lifeSheet } from "../../../../libs/engine/generator/isoLife/sheet.ts";
import { BEAST_CELL, beastAnims, BEASTS } from "../../../../libs/engine/generator/isoLife/animals.ts";
import { ASTRONAUT, astronautAnims, PERSON_CELL, tradeAnims, TRADES } from "../../../../libs/engine/generator/isoLife/people.ts";

export interface Job {
  group: string;
  cell: Cell;
  anims: () => Anim[];
  turn?: (label: string) => number;
}

const root = new URL("../../../../", import.meta.url);
const PNG_DIR = new URL("img/asset-opti/life/", root), CONF_DIR = new URL("iso-config/asset-manager/", root);

export const FAMILIES: Record<string, () => Job[]> = {
  player: () => [{ group: `life_man_${ASTRONAUT.hat === "helmetSpace" ? "astronaut" : "player"}`, cell: PERSON_CELL, anims: astronautAnims }],
  people: () => TRADES.flatMap((t) => [true, false].map((f) => ({ group: `life_man_${t}_${f ? "f" : "m"}`, cell: PERSON_CELL, anims: () => tradeAnims(t, f) }))),
  animals: () => BEASTS.map((b) => ({ group: `life_beast_${b}`, cell: BEAST_CELL, anims: () => beastAnims(b) })),
};

export async function write(job: Job): Promise<number> {
  const anims = job.anims(), png = await encodePng(lifeSheet(anims, job.cell, job.turn));
  await Deno.writeFile(new URL(`${job.group}.png`, PNG_DIR), png);
  await Deno.writeTextFile(new URL(`${job.group}.json`, CONF_DIR), JSON.stringify(lifeGroup(job.group, anims, job.cell), null, 2) + "\n");
  return png.length;
}

if (import.meta.main) {
  await Deno.mkdir(PNG_DIR, { recursive: true });
  for (const family of Deno.args.length ? Deno.args : Object.keys(FAMILIES)) {
    let bytes = 0;
    for (const job of FAMILIES[family]()) bytes += await write(job);
    console.log(family, (bytes / 1e6).toFixed(2), "MB");
  }
}
