/**
 * A save for the browser trial of the trains: the robot's age 8 with a line laid beside the player, a station at
 * each end, a valley crossed by a stone viaduct and a train of four wagons shuttling.
 *   deno run -A --no-lock --no-check trainSave.ts <kept age7 .json.gz> <out .json.gz>
 */
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { parse } from "../../../libs/engine/game/save.ts";
import { reduce } from "../../../libs/engine/game/state.ts";
import type { Action, GameState } from "../../../libs/engine/game/types.ts";
import { GameLand } from "../../../libs/engine/generator/map/land.ts";
import { parseMapFiles } from "../../../libs/engine/generator/map/conf.ts";
import { landConf } from "../../../libs/engine/generator/map/lands.ts";
import { terrace } from "../../../libs/engine/iso/view.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { isoRules } from "../web/js/play/isoRules.ts";

const rules = isoRules(checkRules(JSON.parse(await readGameText())).rules);
const [from, to] = Deno.args;
const kept = await new Response((await Deno.open(from)).readable.pipeThrough(new DecompressionStream("gzip"))).json();
let s: GameState = parse(typeof kept.save === "string" ? kept.save : JSON.stringify(kept.save)).state!;

const player = s.player!, px = Math.floor(player.x), py = Math.floor(player.y), Y = py - 4, X0 = px - 24, X1 = px + 24;
const folder = (dir: string) => Object.fromEntries([...Deno.readDirSync(dir)].filter((f) => f.name.endsWith(".json"))
  .map((f) => [f.name.slice(0, -5), Deno.readTextFileSync(`${dir}/${f.name}`)]));
const plants = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };
const base = parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf;
const level = terrace(new GameLand(landConf(base, "vallee495"), plants).naturalAt(px, py));
const strip = (x: number, y: number) => y >= Y - 2 && y <= Y + 2 && x >= X0 - 1 && x <= X1 + 1;
s = { ...s, placed: s.placed.filter((p) => !p.cells.some((c) => strip(c.x, c.y))), rail: { stations: [], trains: [] } };
const paths = { ...s.paths }, earth = { ...(s.earth ?? {}) }, bridges = { ...(s.bridges ?? {}) };
for (let x = X0; x <= X1; x++) {
  const hollow = x >= px + 5 && x <= px + 11;
  for (let y = Y - 3; y <= Y + 3; y++) {
    delete paths[`${x},${y}`];
    delete bridges[`${x},${y}`];
    earth[`${x},${y}`] = hollow && Math.abs(y - Y) <= 2 ? level - 2 : level;
  }
  paths[`${x},${Y}`] = "rail";
  if (hollow) bridges[`${x},${Y}`] = true;
}
// (the trial pays for its line out of a full store)
const inventory = { size: 60, slots: Object.keys(rules.items.reduce((o, i) => ({ ...o, [i.id]: 1 }), {})).filter((id) => /ingot|plank|coal|stone|gear|steel|brick|wood|rail/.test(id)).map((id) => ({ id, n: 200 })) };
s = { ...s, inventory, paths, earth, bridges, player: { ...s.player, x: px - 3 + 0.5, y: Y + 3.5 } };
const act = (a: Action) => {
  const r = reduce(s, a, rules);
  const no = r.events.find((e) => e.type === "refused");
  if (no) console.log("refused", JSON.stringify(a), JSON.stringify(no));
  s = r.state;
};
act({ type: "rail", op: "station", x: px - 3, y: Y });
act({ type: "rail", op: "station", x: px + 22, y: Y });
const [a, b] = s.rail!.stations.map((x) => x.id);
act({ type: "rail", op: "train", station: a, wagons: 4 });
const id = s.rail!.trains[0]?.id;
if (id !== undefined) act({ type: "rail", op: "schedule", id, stops: [{ station: a, until: "time", seconds: 45 }, { station: b, until: "time", seconds: 10 }] });
console.log("train", JSON.stringify(s.rail!.trains.map((t) => [t.car, t.wagons, t.at, t.tiles.length, t.waiting])), "level", level);
// the page refuses a save with anything to mend: what the cleared strip left without a home goes too
const mended = parse(JSON.stringify(parse(JSON.stringify(s)).state));
if (mended.problems.length) console.log("problems", JSON.stringify(mended.problems.slice(0, 5)));
s = mended.state!;
const out = new Blob([JSON.stringify({ save: JSON.stringify(s) })]).stream().pipeThrough(new CompressionStream("gzip"));
await Deno.writeFile(to, out);
