/**
 * Times the ticks of the rules on one saved game, as the 2D page runs them, and hashes the final state.
 * Command: deno run -A --no-lock --no-check --config deno.json agent-tools/display-speed/ticks.ts <save .json|.json.gz> [ticks=160]
 * Output: one line, ms a tick (mean, p50, p90, p99, max), events, hash (same hash before and after: same results). Writes nothing.
 */
import { GameLand } from "../../libs/engine/generator/map/land.ts";
import { landConf } from "../../libs/engine/generator/map/lands/lands.ts";
import { parseMapFiles } from "../../libs/engine/generator/map/conf.ts";
import { checkCityConf } from "../../libs/engine/generator/city/conf.ts";
import { checkRules } from "../../libs/engine/game/rules.ts";
import { reduce } from "../../libs/engine/game/state.ts";
import { parse } from "../../libs/engine/game/saves/save.ts";
import { LandIso } from "../../apps/game-iso2/web/js/play/land/landIso.ts";
import { worldViewOf } from "../../libs/web/gameUi/play/world/worldView.ts";
import { readMapConfigs } from "../../libs/server/map/mapConfigs.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";
import { readVoxelEnvState } from "../../libs/server/voxel/voxelFiles.ts";
import { readConfigs as readCityConfigs } from "../../apps/generator-city/configFiles.ts";

const [file, count = "160"] = Deno.args;
if (!file) throw new Error("usage: ticks.ts <save .json|.json.gz> [ticks]");
const bytes = (await Deno.open(file)).readable;
const json = await new Response(file.endsWith(".gz") ? bytes.pipeThrough(new DecompressionStream("gzip")) : bytes).json();
const kept = json.save ?? json.content.save, parsed = parse(typeof kept === "string" ? kept : JSON.stringify(kept));
if (!parsed.state) throw new Error(parsed.problems.join(", "));
let s = parsed.state;

const plants = await readVoxelEnvState();
const base = parseMapFiles((await readMapConfigs())["bois-vallee"]).conf;
const rules = checkRules(JSON.parse(await readGameText())).rules;
const camp = checkCityConf(JSON.parse((await readCityConfigs())["bois-vallee"])).conf ?? null;
const code = s.world.id.replace(/^bois-vallee-/, "");
// deno-lint-ignore no-explicit-any
const land = new LandIso(new GameLand(landConf(base, code), { models: plants.models, sheets: plants.sheets } as any, { town: camp, mountains: 5, earthworks: true }));
land.land.sync(s);
// deno-lint-ignore no-explicit-any
const view: any = { ...worldViewOf(land) }, own = land.land.view as any;
for (const k of ["grade", "plot", "town", "canal", "ground", "growLand", "tradeAt"]) if (own[k]) view[k] = own[k];

const ms: number[] = [];
let events = 0;
for (let i = 0; i < Number(count); i++) {
  const t = performance.now(), r = reduce(s, { type: "tick", dt: 0.25 }, rules, view);
  s = r.state;
  events += r.events.length;
  ms.push(performance.now() - t);
  land.land.sync(s);
}
const warm = ms.slice(Math.min(20, ms.length - 1)), sorted = [...warm].sort((a, b) => a - b), q = (k: number) => sorted[Math.floor(sorted.length * k)].toFixed(1);
const hash = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(JSON.stringify(s))));
console.log("ticks", warm.length, "mean", (warm.reduce((a, b) => a + b) / warm.length).toFixed(1), "p50", q(.5), "p90", q(.9), "p99", q(.99), "max", Math.max(...warm).toFixed(1),
  "| events", events, "state", [...hash.slice(0, 6)].map((x) => x.toString(16).padStart(2, "0")).join(""));
Deno.exit(0);
