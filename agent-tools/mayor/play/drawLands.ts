/**
 * Draws 12 new lands, 3 of each sort, for goalRound.ts.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/play/drawLands.ts <out.json>
 * Writes { name: land code } in <out.json> and prints it.
 */
import { drawLand } from "../../../libs/engine/generator/map/lands/landPicture.ts";
import { LAND_TYPES, MEADOW_LETTERS } from "../../../libs/engine/generator/map/lands/lands.ts";
import { parseMapFiles } from "../../../libs/engine/generator/map/conf.ts";
import { MAP_FILES } from "../../../libs/engine/generator/map/types.ts";
import { MAP_CONFIG_DIR } from "../../../libs/server/map/mapConfigs.ts";

const [file] = Deno.args;
if (!file) throw new Error("drawLands.ts <out.json>");
const { conf } = parseMapFiles(Object.fromEntries(MAP_FILES.map((k) => [k, Deno.readTextFileSync(`${MAP_CONFIG_DIR}/bois-vallee/${k}.json`)])));
const names: Record<string, string> = { V: "vallee", B: "mer", I: "iles", M: "montagne" }, out: Record<string, string> = {};
for (const t of LAND_TYPES) {
  for (let i = 1; i <= 3; i++) {
    const drawn = drawLand(conf, { type: t.id, letters: MEADOW_LETTERS }, Math.random);
    if (drawn.rough) console.log("départ pauvre", drawn.code);
    out[`${names[t.id]}${i}`] = drawn.code;
  }
}
Deno.writeTextFileSync(file, JSON.stringify(out, null, 1));
console.log(out);
